import { SftpStorage } from './sftp.storage.js';

afterEach(() => vi.unstubAllEnvs());

it.each([
  ['FILE_STORAGE', 'invalid'],
  ['SFTP_ROOT', '/files/../other'],
  ['SFTP_ROOT', '//'],
  ['SFTP_ROOT', 'relative'],
  ['SFTP_PORT', '65536'],
  ['SFTP_TIMEOUT_MS', '0'],
  ['SFTP_HOST_FINGERPRINT', 'unverified'],
])('rejects invalid %s value %s', (key, value) => {
  vi.stubEnv('FILE_STORAGE', 'sftp');
  vi.stubEnv('SFTP_ROOT', '/files');
  vi.stubEnv('SFTP_PORT', '22');
  vi.stubEnv('SFTP_TIMEOUT_MS', '30000');
  vi.stubEnv('SFTP_HOST_FINGERPRINT', 'SHA256:' + 'A'.repeat(43));
  vi.stubEnv(key, value);
  expect(() => new SftpStorage()).toThrow('Invalid ' + key);
});
