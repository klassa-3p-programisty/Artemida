# Development setup

[Back to documentation index](README.md)

This public edition documents local development, not provisioning of the managed VPS. Install Git, Node.js 24 and npm, and Docker with Compose if using containerized dependencies. Provision your own test PostgreSQL and Redis services. Configure local environment variables using the repository's examples and approved development instructions.

Backend, from the repository root:

```bash
cd Backend/artemida_backend
npm ci
npx --no-install prisma generate --config=prisma7.config.ts
npm run build
```

Apply migrations to a verified local test database as described in [PostgreSQL](postgresql.md). For frontend development, open `Frontend` in a separate terminal and run `npm ci` followed by `npm run dev`. Configure the API target according to the frontend README. Do not use shared credentials without authorization.

The custom operator utilities are not required for local development and are distributed internally.
