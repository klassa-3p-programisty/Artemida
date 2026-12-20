import 'dotenv/config';
import { randomBytes, randomUUID } from 'node:crypto';
import { SftpStorage, digest } from './sftp.storage.js';

async function check() {
  const storage = new SftpStorage();
  if (!storage.enabled) throw new Error('Set FILE_STORAGE=sftp');
  const id = randomUUID();
  const data = randomBytes(131073);
  const hash = digest(data);
  try {
    await storage.write(id, data, hash);
    await storage.read(id, data.length, hash);
  } finally {
    try {
      await storage.remove(id);
    } catch {
      console.error('Check remote cleanup for ' + id + ' and its .part file');
      process.exitCode = 1;
    }
  }
  if (process.exitCode) return;
  console.log('SFTP write, rename, verified read and deletion passed');
}

check().catch((error: unknown) => {
  console.error(error instanceof Error ? error.message : 'SFTP check failed');
  process.exitCode = 1;
});
