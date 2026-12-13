# Server utility source code

[Manual index](../README.md)

These are the six scripts extracted from `artemida-server-tools.txt`, the final server export. No script logic has been changed. Surrounding blank separator lines were removed; a terminal newline is retained. All six pass offline `bash -n`. SHA-256 checksums identify these packaged copies, not a separately verified live-server hash.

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

A successful syntax check does not validate runtime behavior. Known bugs are intentionally documented rather than patched in these source copies; see [validation](../validation.md).
