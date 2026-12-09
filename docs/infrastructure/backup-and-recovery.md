# Backup and recovery

[Back to documentation index](README.md)

Two custom utilities support recovery: `artemida-backup` archives configuration and frontend release material, and `artemida-db-backup` creates PostgreSQL logical dumps. Scheduled systemd jobs automate these operations. The database backup is also part of backend deployment.

The utilities write temporary files, check archive readability and publish completed backups. Readability checks are not equivalent to a successful restore. Protect backup contents as sensitive data, restrict access, and use approved encrypted off-host storage as part of a recovery plan.

Recovery should be rehearsed in an isolated environment. Verify database roles, schema, application compatibility, static assets and authentication before accepting a recovered service. Never overwrite a shared database as a routine test. Exact schedules, storage locations, recovery commands and operational findings are internal.
