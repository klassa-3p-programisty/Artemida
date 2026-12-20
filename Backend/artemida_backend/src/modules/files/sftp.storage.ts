import { Injectable, ServiceUnavailableException } from '@nestjs/common';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { posix } from 'node:path';
import { setTimeout as delay } from 'node:timers/promises';
import ssh2, { type SFTPWrapper, type Callback } from 'ssh2';
const { Client, utils } = ssh2;

export const digest = (data: Uint8Array) =>
  createHash('sha256').update(data).digest('hex');

function settings() {
  const mode = process.env.FILE_STORAGE ?? 'postgres';
  if (mode === 'postgres') return;
  if (mode !== 'sftp') throw new Error('Invalid FILE_STORAGE');
  const required = (key: string) => {
    const value = process.env[key]?.trim();
    if (!value) throw new Error('Missing ' + key);
    return value;
  };
  const port = Number(process.env.SFTP_PORT ?? 22);
  const timeout = Number(process.env.SFTP_TIMEOUT_MS ?? 30000);
  const root = required('SFTP_ROOT');
  const fingerprint = required('SFTP_HOST_FINGERPRINT');
  if (!Number.isInteger(port) || port < 1 || port > 65535)
    throw new Error('Invalid SFTP_PORT');
  if (!Number.isInteger(timeout) || timeout < 1000 || timeout > 120000)
    throw new Error('Invalid SFTP_TIMEOUT_MS');
  if (
    !root.startsWith('/') ||
    posix.normalize(root) === '/' ||
    root.includes('\\') ||
    root.split('/').some((part) => part === '.' || part === '..')
  )
    throw new Error('Invalid SFTP_ROOT');
  if (!/^SHA256:[A-Za-z0-9+/]{43}$/.test(fingerprint))
    throw new Error('Invalid SFTP_HOST_FINGERPRINT');
  const privateKey = readFileSync(required('SFTP_PRIVATE_KEY_PATH'));
  const passphrase = process.env.SFTP_KEY_PASSPHRASE || undefined;
  const key = utils.parseKey(privateKey, passphrase);
  if (key instanceof Error || Array.isArray(key) || !key.isPrivateKey())
    throw new Error('Invalid SFTP private key');
  return {
    root,
    timeout,
    connection: {
      host: required('SFTP_HOST'),
      port,
      username: required('SFTP_USER'),
      privateKey,
      passphrase,
      readyTimeout: Math.min(timeout, 10000),
      hostVerifier: (raw: Buffer) =>
        'SHA256:' +
          createHash('sha256')
            .update(raw)
            .digest('base64')
            .replace(/=+$/, '') ===
        fingerprint,
    },
  };
}

function command(start: (cb: Callback) => void) {
  return new Promise<void>((resolve, reject) =>
    start((error) => (error ? reject(error) : resolve())),
  );
}
function missing(error: unknown) {
  return error instanceof Error && 'code' in error && error.code === 2;
}
async function unlink(sftp: SFTPWrapper, path: string) {
  try {
    await command((cb) => sftp.unlink(path, cb));
  } catch (error) {
    if (!missing(error)) throw error;
  }
}
async function readVerified(
  sftp: SFTPWrapper,
  path: string,
  size: number,
  sha256: string,
) {
  const handle = await new Promise<Buffer>((resolve, reject) =>
    sftp.open(path, 'r', (error, fd) => (error ? reject(error) : resolve(fd))),
  );
  try {
    const length = await new Promise<number>((resolve, reject) =>
      sftp.fstat(handle, (error, stat) =>
        error ? reject(error) : resolve(stat.size),
      ),
    );
    if (length !== size) throw new Error('Remote size mismatch');
    const content = Buffer.alloc(size);
    let offset = 0;
    while (offset < size) {
      const received = await new Promise<number>((resolve, reject) =>
        sftp.read(
          handle,
          content,
          offset,
          Math.min(32768, size - offset),
          offset,
          (error, n) => (error ? reject(error) : resolve(n)),
        ),
      );
      if (!received) throw new Error('Short SFTP read');
      offset += received;
    }
    if (digest(content) !== sha256)
      throw new Error('Remote integrity check failed');
    return content;
  } finally {
    await command((cb) => sftp.close(handle, cb));
  }
}

@Injectable()
export class SftpStorage {
  private readonly config = settings();
  get enabled() {
    return !!this.config;
  }
  private async run<T>(
    id: string,
    operation: (sftp: SFTPWrapper, path: string) => Promise<T>,
  ): Promise<T> {
    const config = this.config;
    if (!config || !/^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/.test(id))
      throw new ServiceUnavailableException();
    const path = posix.join(config.root, id);
    for (let attempt = 0; attempt < 2; attempt++) {
      const client = new Client();
      let timer: NodeJS.Timeout | undefined;
      let rejectedKey = false;
      try {
        return await new Promise<T>((resolve, reject) => {
          timer = setTimeout(
            () => reject(new Error('SFTP timeout')),
            config.timeout,
          );
          client
            .on('error', reject)
            .once('close', () => reject(new Error('SFTP disconnected')));
          client.once('ready', () =>
            client.sftp((error, sftp) => {
              if (error) return reject(error);
              sftp.on('error', reject);
              operation(sftp, path).then(resolve, reject);
            }),
          );
          client.connect({
            ...config.connection,
            hostVerifier: (key: Buffer) => {
              rejectedKey = !config.connection.hostVerifier(key);
              return !rejectedKey;
            },
          });
        });
      } catch (error) {
        if (rejectedKey || missing(error) || attempt === 1)
          throw new ServiceUnavailableException('Storage unavailable');
      } finally {
        clearTimeout(timer);
        client.destroy();
      }
      await delay(200);
    }
    throw new ServiceUnavailableException();
  }
  write(id: string, content: Uint8Array, sha256: string) {
    return this.run(id, async (sftp, path) => {
      // A previous attempt may have completed the rename before losing its reply.
      try {
        await readVerified(sftp, path, content.length, sha256);
        return;
      } catch (error) {
        if (!missing(error)) throw error;
      }
      const temp = path + '.part';
      await unlink(sftp, temp);
      await command((cb) =>
        sftp.writeFile(
          temp,
          Buffer.from(content),
          { flag: 'wx', mode: 0o600 },
          cb,
        ),
      );
      await readVerified(sftp, temp, content.length, sha256);
      await command((cb) => sftp.rename(temp, path, cb));
    });
  }
  read(id: string, size: number, sha256: string) {
    return this.run(id, (sftp, path) => readVerified(sftp, path, size, sha256));
  }
  remove(id: string) {
    return this.run(id, async (sftp, path) => {
      await unlink(sftp, path + '.part');
      await unlink(sftp, path);
    });
  }
}
