# Configuration reference examples

[Manual index](../README.md)

These are reconstructed, secret-free examples from the recorded server configuration, not a byte-for-byte export of live configuration files. Compare before applying. Do not copy over the functioning VPS or use placeholders as secrets.

| File | Intended destination |
| --- | --- |
| [deploy.conf](deploy.conf) | `/var/lib/artemida-deploy/config` (root:root 0600) |
| [postgresql.compose.yml](postgresql.compose.yml) | `/srv/infrastructure/postgresql/compose.yml` |
| [redis.compose.yml](redis.compose.yml) | `/srv/infrastructure/redis/compose.yml` |
| [backend.compose.yml](backend.compose.yml) | `/srv/artemida/backend/compose.yml` |
| [backend.Dockerfile](backend.Dockerfile) | `/srv/artemida/backend/Dockerfile` |
| [backend.Dockerfile.dockerignore](backend.Dockerfile.dockerignore) | `/srv/artemida/backend/Dockerfile.dockerignore` |
| [frontend.Dockerfile](frontend.Dockerfile) | `/srv/artemida/frontend/Dockerfile` |
| [frontend.Dockerfile.dockerignore](frontend.Dockerfile.dockerignore) | `/srv/artemida/frontend/Dockerfile.dockerignore` |
| [backend.env.example](backend.env.example) | Reference only; create private backend `.env` |
| [postgresql.env.example](postgresql.env.example) | Reference only; create private PostgreSQL `.env` |
| [redis.env.example](redis.env.example) | Reference only; create private Redis `.env` |
| [nginx-artemida.conf](nginx-artemida.conf) | `/etc/nginx/sites-available/artemida` (requires valid certificate and auth files) |
| `systemd/` | Four service/timer unit examples in `/etc/systemd/system/` |

Compose requires the existing `artemida-network`. Never publish PostgreSQL or Redis ports. The examples intentionally preserve the recorded development settings, including nonstandard Prisma config, seed exclusion, single shared DB role, Redis password configuration and Basic Auth gate. Known limitations are in [validation](../validation.md). Rotate actual secrets independently; examples contain placeholders only. Use separate env files with mode 0600; avoid printing expanded Compose configuration because it may reveal secrets.
