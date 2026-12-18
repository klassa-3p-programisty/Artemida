# Shared Calendar API implementation

## Result and architecture

The Calendar module adds school-wide and class-scoped shared events to the existing NestJS backend. It uses `AuthGuard`, `RolesGuard`, `CurrentUser`, `PrismaService`, the global success-envelope interceptor and exception filter. It adds no dependencies or frontend implementation and does not change existing HTTP endpoint contracts.

Calendar permissions follow the Calendar API brief. The older [proposed access-control policy](access-control.md) predates shared calendar CRUD; its owner-only CalendarEvent row describes legacy personal records and is not the permission contract for this module. The implemented shared-event contract is documented below and in [the frontend integration guide](../frontend/calendar-api.md).

Class access comes from existing `SchoolClass`, `TeacherAssignment`, `TeacherProfile` and `StudentProfile` relationships. Assignment groups belong to individual tasks and are not reused as school calendar groups. No class/assignment management API is introduced.

Each operation resolves the current user from the database, rejects deleted/blocked users and restricts pending/password-change accounts. Class scopes require active classes and profiles; teacher scopes also require active assignments and subjects. Permission checks, the existing state read, and mutations run in a serializable Prisma transaction. Serialization failures retry up to three attempts, then return 409. PATCH validates the complete merged state, and mutations repeat object scopes in their database predicates. Ownership and role are never taken from input.

An operation whose transaction starts after revocation commits is denied. An overlapping in-flight operation may serialize before revocation and succeed. A serialization retry starts a new transaction and checks permissions again; it must not reuse an authorization decision from the aborted attempt. There is no promise to cancel every request already in flight.

## Files

Paths below are relative to the repository root.

| File | Change |
|---|---|
| `Backend/artemida_backend/src/modules/calendar/calendar.module.ts` | New module with Auth/User/Prisma imports |
| `Backend/artemida_backend/src/modules/calendar/calendar.controller.ts` | Five endpoints, reused guards, strict local validation, complete Swagger responses/errors/examples |
| `Backend/artemida_backend/src/modules/calendar/calendar.service.ts` | CRUD, scopes, merged validation, overlap queries, UTC serialization, soft deletion, transaction retries |
| `Backend/artemida_backend/src/modules/calendar/dto/calendar.dto.ts` | Create/update/query/response DTOs and shared enum contract |
| `Backend/artemida_backend/src/app.module.ts` | Registers CalendarModule |
| `Backend/artemida_backend/prisma/schema.prisma` | Extends the existing CalendarEvent and SchoolClass relation |
| `Backend/artemida_backend/prisma/migrations/20261214090000_shared_calendar/migration.sql` | Data-preserving migration, foreign key, constraints and indexes |
| `Backend/artemida_backend/prisma/seeds/artemida_demo_seed.sql` | Adjusts legacy seed inserts to the preserved `legacyType` column |
| `Backend/artemida_backend/package.json` | Adds `test:calendar`; e2e builds first to test emitted decorator metadata |
| `Backend/artemida_backend/test/calendar.e2e-spec.ts` | HTTP/session/PostgreSQL integration and Swagger tests |
| `Backend/artemida_backend/test/calendar-migration.e2e-spec.ts` | Upgrade from the preceding schema, field preservation and legacy privacy through real HTTP endpoints |
| `Backend/artemida_backend/test/helpers/calendar-proxy.ts` | Isolated Nginx HTTPS helper using the checked-in routing and security rules |
| `docs/infrastructure/configs/nginx-artemida.conf` | Adds calendar to the restricted API allowlist without changing rewrites/authentication/deny rules |
| `docs/infrastructure/nginx-configuration.md` | Proxy deployment requirements, real Swagger/schema paths and verification limits |
| `docs/frontend/calendar-api.md` | Complete frontend contracts, examples, React Query and UI semantics |
| `docs/backend/calendar-implementation.md` | This implementation and deployment report |
| `graphify-out/` | Architecture graph, report, HTML and integrity/coverage notes |

Generated Prisma client and compiled output are local build artifacts. Pre-existing `.gitignore` edits are not part of this feature.

## Database changes

CalendarEvent reuses its existing ID, creator FK, title/description, timestamps and soft-delete fields. Prisma exposes `createdById`, `startAt`, `endAt`, mapped onto the original `userId`, `startsAt`, `endsAt` columns. `User.calendarEvents` remains the inverse creator relation.

The former `type` column is renamed to `legacyType` without rewriting its values. Prisma's `LegacyCalendarEventType` maps to the original PostgreSQL `CalendarEventType` enum. The new API's six-value `CalendarEventType` maps to PostgreSQL `CalendarEventKind`. New columns are `type`, `allDay`, `visibility`, `classId`; `classId` references existing SchoolClass with RESTRICT deletion. No table is dropped, reset or duplicated.

Existing rows default to `LEGACY_PRIVATE`, `OTHER`, `allDay=false`, `classId=null`. They remain excluded from every shared Calendar API operation, including ADMIN. Legacy null `endsAt` remains untouched. `endAt` is therefore nullable in the persistence model but always non-null in the shared-event wire contract. The database CHECK enforces shared events' non-null end, strict interval, title/description lengths, SCHOOL/CLASS consistency and midnight UTC all-day boundaries. Legacy rows are exempt so historical records remain intact. Migration does not guess whether old SCHOOL rows were safe to publish.

New indexes cover visibility/deletion/start, class/deletion/start, type/start and end; the creator/start index remains. Timestamps retain the project's `TIMESTAMP(3)` storage and UTC convention. Inputs require explicit timezones and millisecond-or-lower precision; responses serialize UTC. All-day intervals represent dates with midnight UTC and an exclusive end.

## API and permissions

| Method | Endpoint | Success |
|---|---|---|
| GET | `/calendar/events?from=...&to=...&type=...&classId=...` | 200, enveloped array |
| GET | `/calendar/events/:id` | 200, enveloped event |
| POST | `/calendar/events` | 201, enveloped event |
| PATCH | `/calendar/events/:id` | 200, enveloped event |
| DELETE | `/calendar/events/:id` | 204, no body |

| Role | Read | Create | Update/delete |
|---|---|---|---|
| ADMIN | All shared events | SCHOOL / active CLASS | Any shared event; updates must target an active class |
| TEACHER | SCHOOL + active assigned classes | Assigned CLASS only | Own CLASS events with continued access; destination class must also be assigned |
| STUDENT | SCHOOL + current active class | No | No |
| TESTER | No | No | No |

The list requires a validated interval of at most 366 elapsed days. Query semantics are `[from,to)` with `startAt < to && endAt > from`; order is start then ID. A class filter excludes school-wide events. Inaccessible classes and event IDs use the same 404 as nonexistent/deleted records. A forbidden role/action returns 403. Unknown body/query properties, invalid merged states, and malformed IDs return 400. Database errors are never returned directly.

## Verification

Run commands in `Backend/artemida_backend`. The integration suite intentionally requires an explicit `CALENDAR_TEST_DATABASE_URL` with a loopback host and a database name beginning `artemida_calendar_test_`. It never falls back to the project's database URL. Create a fresh disposable database first. The suite applies committed migrations and adds uniquely named fixtures; it does not reset or drop the database. Session middleware uses an in-memory store only inside the test harness; the production application still uses Redis.

The migration suite additionally requires a separate, **fresh** `CALENDAR_MIGRATION_TEST_DATABASE_URL` with the same loopback/name restrictions. It refuses existing public tables rather than resetting them. It executes all committed migrations preceding `20261214090000_shared_calendar`, inserts both PERSONAL and SCHOOL records with null and non-null end times, then executes the exact calendar migration file. Tests compare all original fields and exercise list/detail/update/delete privacy for the migrated records. Use a new empty database name when rerunning this suite.

Proxy verification requires `CALENDAR_TEST_NGINX_BIN` (an absolute path to Nginx) and `CALENDAR_TEST_OPENSSL_BIN` (an OpenSSL binary, or `openssl` on PATH). Install these test tools separately; no application dependency is added. Windows test tooling can be obtained from [official Nginx downloads](https://nginx.org/en/download.html). The helper generates temporary trusted test certificates, a Basic Auth password file and DH parameters. It adapts only the checked-in HTTPS virtual host's ports, filesystem paths, server name and TLS files to local fixtures. It preserves the proxy paths, rewrites, query strings, Basic Auth and restricted-route responses; nothing contacts or configures the live VPS. Temporary proxy files are removed after the tests.

```powershell
npx prisma generate --config prisma7.config.ts
npx prisma validate --config prisma7.config.ts
npm run build
npm test
npm run lint
npx tsc --noEmit

$env:CALENDAR_TEST_DATABASE_URL = 'postgresql://<test-user>@127.0.0.1:<test-port>/artemida_calendar_test_api'
$env:CALENDAR_MIGRATION_TEST_DATABASE_URL = 'postgresql://<test-user>@127.0.0.1:<test-port>/artemida_calendar_test_legacy_fresh'
$env:CALENDAR_TEST_NGINX_BIN = '<absolute-path-to-nginx.exe>'
$env:CALENDAR_TEST_OPENSSL_BIN = '<absolute-path-to-openssl.exe>'
npm run test:calendar
# Full PostgreSQL suite, including migration and proxy checks (also builds first):
npm run test:e2e
```

Without the corresponding explicit database URL, that database suite is reported as skipped, not passed; without the Nginx variable, the three proxy tests are skipped. Full verification requires all variables above and zero skipped tests. The tests import the compiled application to retain production TypeScript decorator metadata and the Nest Swagger plugin. They exercise real authentication/login sessions, role and relationship changes, CRUD, IDOR protection, invalid/missing input, merged PATCH state, all-day/multi-day events, overlaps/touching boundaries, filtering, empty results, concurrency, database constraints, retry exhaustion and Swagger schemas. Creation retains the `allDay: false` default; the generated PATCH schema has no `allDay` default, and a title-only PATCH preserves a stored all-day interval.

The synchronized revocation test pauses an HTTP mutation after its real access checks and before its real update. A second serializable transaction reads the event and revokes the assignment, then commits. Resuming the mutation creates a PostgreSQL SSI dependency cycle: PostgreSQL aborts its first attempt, and the service's fresh retry returns 404 under the revoked scope. Assertions verify the unchanged event, three real transaction invocations (mutation, revocation, retry), serializable isolation throughout, and denial of subsequent teacher reads/updates/deletes. Synchronization uses explicit promise barriers, not sleep delays or simulated serialization errors. The pre-existing retry-exhaustion test separately uses a mocked error to verify the 409 response.

### Final pre-merge verification — 2026-12-14

| Original finding | Resolution and evidence |
|---|---|
| HIGH: Calendar proxy routing | Resolved. Added only `calendar` to the restricted API regex. Real local Nginx forwarded a session-authenticated request to the Calendar backend and returned its PostgreSQL fixture. Existing rewrites, Basic Auth and deny boundaries passed verification. |
| LOW: Swagger URLs | Resolved. Direct UI `/api`, proxied UI `/docs/`, and JSON `/api-json` on both origins were exercised against the application and local HTTPS proxy. `/docs` redirect and Swagger CSS also passed; `/api/api` remained denied. |
| LOW: PATCH schema default | Resolved. Create schema retains `allDay.default=false`; update schema has no `allDay` default. A title-only HTTP PATCH preserved a stored `allDay=true` interval. Validation and the wire contract are unchanged. |
| LOW: Missing regressions | Resolved. Added reproducible preceding-schema migration tests and the synchronized real PostgreSQL revocation/serialization-retry test to the repository. No production authorization or transaction code was changed. |

| Executed check | Result |
|---|---|
| `npm run test:e2e` (includes backend build) | **59 passed, 0 skipped**, 2 files: 53 API/Swagger/authorization tests + 3 HTTPS proxy tests + 3 migration tests |
| `npm test` | **5 passed**, 2 files |
| `node node_modules/typescript/bin/tsc --noEmit --incremental false` | Passed |
| `npm run build` | Passed, including the final e2e script's build |
| `npm run lint` | Exit 0; 10 pre-existing warnings, none in the changed Calendar/test files |
| `npx prisma validate --config prisma7.config.ts` | Passed |
| Prisma `migrate diff --from-config-datasource --to-schema prisma/schema.prisma --config prisma7.config.ts --exit-code` | No difference on **both** the API-test database and the legacy-upgrade database |
| Generated Swagger schemas | Passed regression assertions for create/update defaults, enums, endpoints and session security |
| Real Nginx HTTPS proxy | **3 passed**; Nginx 1.30.9 configuration validation and HTTP forwarding/security/URL checks |
| Frontend guide TypeScript examples | Compiled together in memory with strict TypeScript checking: **0 diagnostics** |

Verification used only local disposable PostgreSQL databases with names beginning `artemida_calendar_test_`. No configured development/shared database was migrated or reset. Nginx ran on loopback with temporary TLS and auth fixtures; the desktop sandbox required an approved test execution outside its filesystem restrictions for the Nginx executable. The live VPS, its maintained configuration, production certificates, and production Redis session store were not inspected or changed. The isolated test session store is documented above. Local functional verification is complete; production deployment and the post-deployment smoke check remain operator responsibilities.

## Migration and deployment

1. Back up the target database and verify the migration in staging. Coordinate backend deployment with the column rename and regenerated Prisma client. Old generated clients must not write calendar data after migration.
2. From the backend directory, with `DATABASE_URL` set to the intended deployment database, apply `npx prisma migrate deploy --config prisma7.config.ts`.
3. Generate the matching client with `npx prisma generate --config prisma7.config.ts`, build with `npm run build`, then start the backend using the existing deployment procedure. In an image build, generation/build may precede deployment; migrations must complete before the new application serves requests.
4. Have the authorized infrastructure operator update the restricted Nginx API regex to the current checked-in allowlist (`^/api/(auth|dashboard|notifications|calendar|classes|subjects)(/|$)`, including the subsequent BE-012 routes), retain the rewrite and all authentication/deny rules, validate with `nginx -t`, and reload through the existing deployment procedure. This task does not perform that live action.
5. Verify session-authenticated `/api/calendar/events` through the proxy, Swagger at `/docs/`, and OpenAPI JSON at `/api-json`. Direct backend Swagger/schema paths remain `/api` and `/api-json`. Existing legacy records should not appear as shared events. Do not run `migrate reset`, `db push`, demo seeds or a destructive rollback on shared environments.

This task prepared and tested the migration but did not apply it to the configured project database. Demo seeds remain legacy-only and intentionally do not publish shared calendar entries. To test the API interactively after migration, create an event through ADMIN or an assigned TEACHER account.

## Decisions and limits

- The API manages shared events only. Legacy private records are preserved without implicit publication; there is no legacy CRUD/migration-to-shared endpoint.
- Class access is dynamic: new transactions after student transfer or teacher assignment revocation lose access, including to authored events. Overlapping transactions follow the serializable ordering described above.
- ADMIN can read/delete existing shared events of a soft-deleted class; create/update needs an active target class.
- Every event requires a positive duration; all-day end dates are exclusive. Long events are allowed; requested ranges are bounded to 366 days. Lists are not truncated or paginated.
- Deletes set `deletedAt`; no restore endpoint is introduced.
- No frontend implementation, recurrence, synchronization, notifications, calendar groups, new authentication or class management is added.
- Other modules' authentication behavior is unchanged; the Calendar service additionally enforces current active user state for its own operations.
