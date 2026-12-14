# Server utility source code

[Manual index](../README.md)

These six scripts originated in the final server export. `artemida-deploy` is now the reviewed v2.0.1 candidate with bounded builds, signal cleanup and lock handling; the other five retain the exported logic. See [Deploy Manager](../deploy-manager.md) for the incident audit, regression tests and controlled installation/recovery procedure. Checksums identify packaged copies, not separately verified live-server files.

| File | Mode on VPS | Documentation |
| --- | --- | --- |
| [artemida-status](artemida-status) | 0755 | [Monitoring](../monitoring.md) |
| [artemida-backup](artemida-backup) | 0700 | [Backup and recovery](../backup-and-recovery.md) |
| [artemida-db-backup](artemida-db-backup) | 0700 | [Backup and recovery](../backup-and-recovery.md) |
| [artemida-access](artemida-access) | 0700 | [Access Manager](../access-manager.md) |
| [artemida-access-sync](artemida-access-sync) | 0700 | [Access Manager](../access-manager.md) |
| [artemida-deploy](artemida-deploy) | 0700 | [Deploy Manager](../deploy-manager.md) |

Expected owner is root:root. Files use their installed executable names without `.sh`. The ZIP preserves Unix mode metadata, but extraction on Windows may not preserve it; use `install` with explicit ownership/mode on Linux. Avoid running directly from a checkout. See [installation](../installation.md) for controlled installation.

Verify packaged contents on Linux:

```bash
cd scripts
sha256sum -c SHA256SUMS
for script in artemida-*; do bash -n "$script" || exit 1; done
```

A successful syntax check does not validate runtime behavior. Run the deploy-manager regressions under `tests/` only in an explicitly opted-in disposable Linux container. External Docker/systemd commands are test doubles; Bash, GNU timeout, process groups and flock are real. This is separate from real Docker image build/startup checks. See [validation](../validation.md) for the scope of earlier operator records.
