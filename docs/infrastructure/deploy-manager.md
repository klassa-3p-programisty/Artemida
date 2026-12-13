# Deploy Manager

[Back to documentation index](README.md)

Deploy Manager v2.0.0 supports manual releases. It validates prerequisites, updates the configured source branch without rewriting history, builds release artifacts and records outcomes. Backend deployment builds runtime and migration images, backs up PostgreSQL, applies migrations, recreates the backend and checks health. Frontend deployment builds static assets, validates the output and switches the active release.

| Command (authorized operator only) | Purpose |
| --- | --- |
| `sudo artemida-deploy help` | Command help |
| `sudo artemida-deploy check` | Prerequisite validation |
| `sudo artemida-deploy status` | Infrastructure and backend health |
| `sudo artemida-deploy version` | Version and artifact information |
| `sudo artemida-deploy logs` | Recent deployment logs |
| `sudo artemida-deploy history` | Operation history |
| `sudo artemida-deploy releases` | Release inventory |
| `sudo artemida-deploy backend` | Deploy backend |
| `sudo artemida-deploy frontend` | Deploy frontend |
| `sudo artemida-deploy all` | Deploy backend then frontend |
| `sudo artemida-deploy rollback backend` | Activate previous backend image |
| `sudo artemida-deploy rollback frontend` | Activate previous frontend release |
| `sudo artemida-deploy cleanup` | Preview release cleanup |
| `sudo artemida-deploy cleanup --apply` | Apply reviewed cleanup |

A full deployment is sequential, not a distributed transaction. Backend rollback requires confirmation and does not undo migrations; verify schema compatibility before proceeding. Preview cleanup before authorizing removal. Demo seed is never automatically executed. Installation and live configuration are internal.
