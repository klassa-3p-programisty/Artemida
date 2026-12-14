import { execFileSync, spawn, type ChildProcess } from 'node:child_process';
import { mkdir, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { createServer, connect } from 'node:net';
import { request } from 'node:https';
import type { IncomingHttpHeaders } from 'node:http';
import { basename, dirname, join, resolve } from 'node:path';
import { setTimeout as delay } from 'node:timers/promises';

export interface ProxyResponse {
  status: number;
  headers: IncomingHttpHeaders;
  text: string;
}

// Test-only adapter of the checked-in HTTPS virtual host. Routing, rewrites,
// Basic Auth and deny rules are retained; only local ports/paths/TLS files change.
export async function startCalendarProxy(backendPort: number) {
  const binary = process.env.CALENDAR_TEST_NGINX_BIN!;
  const openssl = process.env.CALENDAR_TEST_OPENSSL_BIN ?? 'openssl';
  const tempRoot = resolve('.temp');
  await mkdir(tempRoot, { recursive: true });
  const directory = await mkdtemp(join(tempRoot, 'calendar-proxy-'));
  const nginxPath = (path: string) => path.replaceAll('\\', '/');
  const prefix = `${nginxPath(directory)}/`;
  let child: ChildProcess | undefined;

  async function stop() {
    if (child && child.exitCode === null && child.signalCode === null) {
      const closed = new Promise<void>((done) =>
        child!.once('close', () => done()),
      );
      try {
        execFileSync(binary, ['-p', prefix, '-c', 'nginx.conf', '-s', 'quit'], {
          windowsHide: true,
          stdio: 'pipe',
        });
      } finally {
        // Single-process Nginx: this targets only the helper started by this test.
        if (child.exitCode === null && child.signalCode === null) child.kill();
        await closed;
      }
    }
    if (
      dirname(directory) !== tempRoot ||
      !basename(directory).startsWith('calendar-proxy-')
    ) {
      throw new Error('Refusing to remove an unexpected proxy test directory');
    }
    await rm(directory, { recursive: true, force: true });
  }

  try {
    const portServer = createServer();
    await new Promise<void>((done) => portServer.listen(0, '127.0.0.1', done));
    const address = portServer.address();
    if (!address || typeof address === 'string')
      throw new Error('Missing local proxy port');
    const port = address.port;
    await new Promise<void>((done, reject) =>
      portServer.close((error) => (error ? reject(error) : done())),
    );

    const certificate = join(directory, 'server.crt');
    const key = join(directory, 'server.key');
    const dhparam = join(directory, 'dhparam.pem');
    execFileSync(
      openssl,
      [
        'req',
        '-x509',
        '-newkey',
        'rsa:2048',
        '-nodes',
        '-days',
        '1',
        '-keyout',
        key,
        '-out',
        certificate,
        '-subj',
        '/CN=localhost',
        '-addext',
        'subjectAltName=DNS:localhost,IP:127.0.0.1',
      ],
      { windowsHide: true, stdio: 'pipe' },
    );
    execFileSync(
      openssl,
      [
        'genpkey',
        '-genparam',
        '-algorithm',
        'DH',
        '-pkeyopt',
        'group:ffdhe2048',
        '-out',
        dhparam,
      ],
      { windowsHide: true, stdio: 'pipe' },
    );
    const password = 'CalendarProxyTestOnly';
    const passwordHash = execFileSync(
      openssl,
      ['passwd', '-apr1', '-salt', 'caltest', password],
      { windowsHide: true, encoding: 'utf8' },
    ).trim();
    await writeFile(
      join(directory, 'users.htpasswd'),
      `calendar_proxy:${passwordHash}\n`,
    );
    await writeFile(
      join(directory, 'ssl-options.conf'),
      'ssl_protocols TLSv1.2 TLSv1.3;\n',
    );
    await writeFile(
      join(directory, 'index.html'),
      'Isolated calendar proxy test',
    );

    const source = await readFile(
      resolve('../../docs/infrastructure/configs/nginx-artemida.conf'),
      'utf8',
    );
    const httpsHost = source
      .slice(0, source.indexOf('\nserver {', 1))
      .replace('server_name artemida.mooo.com;', 'server_name localhost;')
      .replace(
        'listen [::]:443 ssl ipv6only=on;',
        '# IPv4 loopback only in the isolated test.',
      )
      .replace('listen 443 ssl;', `listen 127.0.0.1:${port} ssl;`)
      .replaceAll('http://127.0.0.1:3000', `http://127.0.0.1:${backendPort}`)
      .replace('/etc/nginx/auth/all.htpasswd', `${prefix}users.htpasswd`)
      .replace('/var/www/artemida', nginxPath(directory))
      .replace('/var/log/nginx/artemida.access.log', `${prefix}access.log`)
      .replace('/var/log/nginx/artemida.error.log', `${prefix}error.log`)
      .replace(
        '/etc/letsencrypt/live/artemida.mooo.com/fullchain.pem',
        nginxPath(certificate),
      )
      .replace(
        '/etc/letsencrypt/live/artemida.mooo.com/privkey.pem',
        nginxPath(key),
      )
      .replace(
        '/etc/letsencrypt/options-ssl-nginx.conf',
        `${prefix}ssl-options.conf`,
      )
      .replace('/etc/letsencrypt/ssl-dhparams.pem', nginxPath(dhparam));
    await mkdir(join(directory, 'logs'));
    await mkdir(join(directory, 'temp'));
    await writeFile(
      join(directory, 'nginx.conf'),
      `pid "${prefix}nginx.pid";\nerror_log "${prefix}startup.log" notice;\nevents { worker_connections 128; }\nhttp { ${httpsHost} }\n`,
    );
    execFileSync(binary, ['-p', prefix, '-c', 'nginx.conf', '-t'], {
      windowsHide: true,
      stdio: 'pipe',
    });
    child = spawn(
      binary,
      [
        '-p',
        prefix,
        '-c',
        'nginx.conf',
        '-g',
        'daemon off; master_process off;',
      ],
      { windowsHide: true, stdio: 'pipe' },
    );
    let startupError: Error | undefined;
    child.on('error', (error) => {
      startupError = error;
    });
    // Readiness polling only; authorization race tests use explicit promise barriers.
    const deadline = Date.now() + 10000;
    while (true) {
      if (startupError) throw startupError;
      if (child.exitCode !== null)
        throw new Error(
          `Nginx exited: ${await readFile(join(directory, 'startup.log'), 'utf8')}`,
        );
      const ready = await new Promise<boolean>((done) => {
        const socket = connect(port, '127.0.0.1');
        socket.once('connect', () => {
          socket.destroy();
          done(true);
        });
        socket.once('error', () => done(false));
      });
      if (ready) break;
      if (Date.now() >= deadline) throw new Error('Nginx readiness timed out');
      await delay(25);
    }
    const ca = await readFile(certificate);
    return {
      stop,
      async request(
        path: string,
        options: {
          basicAuth?: boolean;
          cookie?: string;
          method?: string;
          body?: unknown;
        } = {},
      ): Promise<ProxyResponse> {
        const body =
          options.body === undefined ? undefined : JSON.stringify(options.body);
        return new Promise((done, reject) => {
          const req = request(
            {
              host: '127.0.0.1',
              port,
              path,
              method: options.method ?? 'GET',
              ca,
              headers: {
                ...(options.basicAuth === false
                  ? {}
                  : {
                      Authorization: `Basic ${Buffer.from(`calendar_proxy:${password}`).toString('base64')}`,
                    }),
                ...(options.cookie ? { Cookie: options.cookie } : {}),
                ...(body
                  ? {
                      'Content-Type': 'application/json',
                      'Content-Length': Buffer.byteLength(body),
                    }
                  : {}),
              },
            },
            (res) => {
              const chunks: Buffer[] = [];
              res.on('data', (chunk: Buffer) => chunks.push(chunk));
              res.on('end', () =>
                done({
                  status: res.statusCode ?? 0,
                  headers: res.headers,
                  text: Buffer.concat(chunks).toString('utf8'),
                }),
              );
              res.on('error', reject);
            },
          );
          req.on('error', reject);
          req.setTimeout(10000, () =>
            req.destroy(new Error('Proxy request timed out')),
          );
          req.end(body);
        });
      },
    };
  } catch (error) {
    await stop();
    throw error;
  }
}
