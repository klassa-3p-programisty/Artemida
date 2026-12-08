# PostgreSQL and demo data

[Back to documentation index](README.md)

PostgreSQL stores application records. Prisma manages the schema and committed migrations. Configure `DATABASE_URL` for your own disposable development database; never use shared server credentials in a local example.

## Local migrations

From `Backend/artemida_backend`, with a verified test database:

```bash
npm ci
npx --no-install prisma migrate status --config=prisma7.config.ts
npx --no-install prisma migrate deploy --config=prisma7.config.ts
```

## Demo seed

The package script `npm run db:seed:demo` executes `prisma/seeds/artemida_demo_seed.sql`. Because the repository uses a nonstandard Prisma config filename, the explicit invocation is:

```bash
npm run db:seed:demo -- --config=prisma7.config.ts
```

The SQL is intended only for a fresh migrated test database. It starts a transaction, rejects existing User or SchoolClass records, inserts synthetic records with fixed IDs, adjusts sequences and commits. It is not idempotent. Verify that the entire database is empty before running it; never reset an existing database to bypass the guard. Sequence changes may survive a failed transaction.

For Docker-based development, use a separate disposable PostgreSQL instance and a Node development container containing the source, seed SQL and Prisma CLI. Apply migrations first and run the same npm command inside the development container. Do not run it in a production runtime image or against a shared database. The explicit local and isolated Docker procedures have not been independently execution-tested during documentation preparation.

Seeding is manual and is not part of the deployment lifecycle. Backend rollback does not reverse database migrations.

Repository references: [package.json](../../Backend/artemida_backend/package.json), [Prisma configuration](../../Backend/artemida_backend/prisma7.config.ts), [seed SQL](../../Backend/artemida_backend/prisma/seeds/artemida_demo_seed.sql).
