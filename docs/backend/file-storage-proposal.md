# BE-014 private storage · SFTP rollout

The approved target is a dedicated private file server. The backend uses SFTP
over SSH. PostgreSQL owns metadata, permissions, attachment relationships
and recovery state. The adapter can be tested on loopback. Production
acceptance still requires the actual server and network route.

## Provision the server

1. Use a dedicated key-only account restricted to SFTP, with shell and forwarding
   disabled. For OpenSSH see [internal-sftp and ChrootDirectory](https://man.openbsd.org/sshd_config).
   Keep the jail root administrator-owned. Create a private writable directory
   such as `/files` inside it. Use a separate directory per environment.
   Allow create, stat, read, rename and delete within that directory.
2. Install the client public key on the server. Mount the matching private key
   read-only for the backend service outside the repository. Supply any
   passphrase through the deployment secret manager.
3. Obtain the negotiated SSH host key fingerprint from the administrator
   through a trusted channel. For an Ed25519 host key the server console command
   is `ssh-keygen -lf /etc/ssh/ssh_host_ed25519_key.pub -E sha256`.
   Copy only the `SHA256:...` field. The [ssh2 host verifier](https://github.com/mscdex/ssh2)
   checks the raw server key on each connection. Investigate mismatches before
   rotating the pin.
4. Prefer private routing. For an optional ngrok TCP tunnel use its TCP hostname
   and assigned external port, without a URL scheme. Pin the same SSH server
   key. Test tunnel restart and endpoint changes before using school data.

## Configure and verify

Run commands in `Backend/artemida_backend`. See [.env.example](../../Backend/artemida_backend/.env.example).
Set these variables in the backend environment only.

| Variable | Value |
|---|---|
| FILE_STORAGE | Set explicitly to `sftp` for remote writes. Default `postgres` keeps local development compatible. |
| SFTP_HOST, SFTP_PORT | SSH host and TCP port (default 22) |
| SFTP_USER | Restricted account |
| SFTP_ROOT | Absolute directory as seen by SFTP, e.g. `/files` |
| SFTP_PRIVATE_KEY_PATH | Path on the backend host to the private key |
| SFTP_KEY_PASSPHRASE | Optional secret for an encrypted private key |
| SFTP_HOST_FINGERPRINT | OpenSSH SHA256 fingerprint without padding |
| SFTP_TIMEOUT_MS | Per attempt, default 30000, range 1000–120000 |

```sh
npm ci
npx prisma generate --config prisma7.config.ts
npm run build
npm run storage:check
```

Run the check with the same network and OS permissions as the service.
It writes 131073 random bytes, verifies the temporary file, renames it,
reads and checks the final object and attempts removal even on failure.
It uses no application database. Require exit code zero. If cleanup fails,
inspect the reported UUID and its `.part` sibling under the configured root.
The check has no database row for scheduled cleanup.

Back up the target database, confirm DATABASE_URL and run
`npx prisma migrate deploy --config prisma7.config.ts` before starting the new
backend. Coordinate all instances so old cleanup workers are stopped before
the first remote upload. Existing database bytes remain readable. There is
no bulk migration. Verify teacher upload, student download, submission,
teacher review and unrelated-user denial with synthetic accounts. Measure
maximum-size transfers and tune proxy timeouts and concurrency. Check disk
quota, backup retention and a coordinated restore of both stores.

## API and recovery

- Send multipart `files` to `POST /api/files`. Teachers may include an owned
  `assignmentId`. Students submit the returned UUIDs as `fileIds`. Access
  through `GET /api/files/{id}/download` requires current authorization.
  Clients never supply server paths. No public file URLs are issued.
- Defaults are 5 files of 10 MiB each. Keep FILE_MAX_COUNT × FILE_MAX_BYTES
  within 50 MiB and allow multipart overhead at the proxy. The backend buffers
  uploads and verified downloads. Type checks do not replace malware scanning.
- STAGING rows reserve UUIDs. The backend writes private UUID.part files,
  checks size and SHA256, then renames within the same directory. It can
  reconnect once and verify an already completed rename. Only after the
  whole batch succeeds does a short transaction recheck authorization and
  publish READY rows. Remote transfers run outside database transactions.
- An unavailable server or failed integrity check returns HTTP 503. There is
  no silent fallback. Check connectivity, pin, credentials, permissions,
  capacity and backups. Restore damaged bytes from a trusted copy.
- Failed batches enter DELETING. The hourly sweep also claims abandoned
  STAGING rows after one hour and expired unbound READY files after
  FILE_ORPHAN_HOURS (default 24). Expired files immediately lose access
  and binding eligibility. Each sweep retries up to 100 pending deletions.
  Bound files remain available subject to parent permissions.
- Monitor counts and oldest timestamps by sftpState in PrivateFile. Investigate
  persistent DELETING rows and cleanup warnings. Preserve metadata until
  remote cleanup succeeds. Switching back to postgres permits local writes
  but disables remote reads and cleanup. Restore SFTP configuration to resume.
  Keep the migrated schema and compatible backend while remote rows exist.

## Reproduce the isolated SFTP test

Use a disposable migrated loopback PostgreSQL database named
`artemida_classes_test_<suffix>` with a lowercase alphanumeric suffix.
Set SPRINT_TEST_DATABASE_URL to its PostgreSQL URL with explicit credentials,
127.0.0.1 and port. Use that same URL for DATABASE_URL during test migrations.
After dependency installation and Prisma generation, run in PowerShell

```powershell
$env:DATABASE_URL = $env:SPRINT_TEST_DATABASE_URL
npx prisma migrate deploy --config prisma7.config.ts
python -m venv .temp/sftp-venv
$env:SFTP_TEST_PYTHON = (Resolve-Path .temp/sftp-venv/Scripts/python.exe).Path
& $env:SFTP_TEST_PYTHON -m pip install asyncssh==2.25.0
npm test
npm run test:e2e -- test/sftp.e2e-spec.ts
```

On Linux use the virtual environment's bin/python. Python is only needed
for the opt-in test. Without SFTP_TEST_PYTHON the fixture test is skipped.
It generates temporary client and server keys and listens on loopback.
It exercises host rejection, lost rename replies, corruption, unauthorized
downloads, batch rollback, deferred deletion and legacy database reads.
