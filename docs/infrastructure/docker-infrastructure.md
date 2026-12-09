# Docker infrastructure

[Back to documentation index](README.md)

The backend uses a multi-stage Node.js build: install dependencies, generate Prisma Client, compile NestJS, and prepare a production runtime. A separate migration target retains the Prisma CLI. The frontend build exports static assets rather than requiring a permanent frontend application container.

PostgreSQL and Redis use persistent volumes. Do not remove volumes during routine application updates. Use the repository lockfiles and `npm ci` for reproducible dependency installation. Review image versions before upgrades.

Generic diagnostics for an authorized development environment:

```bash
docker compose version
docker compose ps
docker compose logs --tail 100
docker system df
```

The deployed Dockerfiles and Compose settings are maintained separately by infrastructure operators. These commands do not reproduce the managed server.
