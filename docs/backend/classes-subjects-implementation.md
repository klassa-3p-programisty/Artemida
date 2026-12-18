# BE-012 implementation report

Verified locally on 2026-12-16 (Europe/Kiev). No commits, pushes, merges or live deployment were performed.

## Implementation summary

Implemented session-authenticated class and subject lookups with role and object scopes applied in Prisma queries. ClassesModule and SubjectsModule use thin controllers, explicit DTOs, injected services and the existing AuthGuard, RolesGuard, CurrentUser decorator, response envelope and exception filter. TeachingModule exports reusable access predicates and a complete teacher-class-subject assignment check for future task creation.

Each lookup selects only `id` and `name`, orders by name/id, excludes soft-deleted authorization parents and returns unique parent records without application-memory deduplication. No pagination or extra public endpoints were introduced. The subject filter scopes the same teacher assignment by both class and subject; independent memberships cannot grant a cross-product of permissions.

The restricted Nginx allowlist includes the two routes. Swagger selects the appropriate relative server URL for direct access and proxy access. Frontend pages and the Tasks module were not changed.

## Requirements traceability

| Requirement | Implementation | Evidence |
|---|---|---|
| BE-012 classes lookup | ClassesController / ClassesService / classScope | PostgreSQL admin, teacher and student response tests; ordering and exact DTO tests |
| BE-012 subjects and contexts | SubjectsController / SubjectsService / subjectScope | Per-class teacher/student/admin tests; cross-product regression |
| Teacher + class + subject authorization | Existing TeacherAssignment and TeachingAccessService | Positive and negative requireTeachingAssignment tests; no admin/student write bypass |
| Authentication and account state | Existing guards plus fresh actor lookup | Missing/invalid/expired session, BLOCKED, PENDING, required password, deleted user and TESTER tests |
| Object authorization / IDOR | Scoped existence check and nested relational predicates | Inaccessible/nonexistent class errors identical; cross-class and cross-teacher tests |
| Soft deletion and membership changes | deletedAt filters across assignment, class, subject, profiles and users | PostgreSQL revocation/deletion and class transfer tests |
| Minimal data exposure | Explicit id/name select and DTOs | Exact response key assertions, including student subjects |
| Validation | Strict local ValidationPipe and SubjectsQueryDto | 14 malformed values plus repeated, structured and unsupported query tests |
| Test fixtures and database integrity | Guarded idempotent seed, existing composite unique/FKs | Seed snapshot/idempotency test, database guard, duplicate and foreign-key rejection tests |
| Swagger and API prefix | Decorators, DTOs, proxy-aware Swagger options | Direct UI/assets/schema checks, array/security/query/error schemas, real Nginx public-prefix checks |
| Frontend integration | Backend/artemida_backend/test/classes-subjects-seed.spec.ts | New: 18 seed environment-boundary unit tests |
| docs/frontend/classes-subjects-api.md | Documentation reviewed against actual DTOs, frontend env/fetch and TanStack Query conventions |
| Admin management boundary | Read-only controllers; documented administrator boundary | No mutation endpoints added; task-context helper rejects non-teachers |
| Regression | Existing unit, Calendar API and migration suites | All 130 final tests passed |
| CLASS-001–005 / TASK-003 original acceptance criteria | Original source specifications were unavailable in this repository | No independent verification claimed. Their BE-012 brief-derived needs are covered above; future task writes must use full-context authorization. |

The existing access-control document is explicitly proposed policy. It was used for context, together with the attached implementation brief and actual schema; the report does not imply that unrelated BE-004 endpoints already enforce every proposed policy rule.

## Modified files

Paths below are relative to the repository root. Files marked new were created for this feature.

| Path | Change and purpose |
|---|---|
| Backend/artemida_backend/package.json | Adds isolated seed and feature test commands |
| Backend/artemida_backend/src/app.module.ts | Registers ClassesModule and SubjectsModule |
| Backend/artemida_backend/src/main.ts | Enables proxy-aware Swagger document options |
| Backend/artemida_backend/src/common/swagger/proxy-aware-options.ts | New: chooses `/` or `/api` as a same-origin Swagger server |
| Backend/artemida_backend/src/modules/classes/classes.module.ts | New: class module wiring |
| Backend/artemida_backend/src/modules/classes/classes.controller.ts | New: guarded GET /classes and Swagger operation |
| Backend/artemida_backend/src/modules/classes/classes.service.ts | New: scoped class query |
| Backend/artemida_backend/src/modules/classes/dto/class.dto.ts | New: numeric id/name response contract and strict empty-query DTO |
| Backend/artemida_backend/src/modules/subjects/subjects.module.ts | New: subject module wiring |
| Backend/artemida_backend/src/modules/subjects/subjects.controller.ts | New: guarded GET /subjects and Swagger operation |
| Backend/artemida_backend/src/modules/subjects/subjects.service.ts | New: scoped subject query and selected-class authorization |
| Backend/artemida_backend/src/modules/subjects/dto/subject.dto.ts | New: response and validated optional filter DTOs |
| Backend/artemida_backend/src/modules/teaching/teaching.module.ts | New: shared authorization module export |
| Backend/artemida_backend/src/modules/teaching/teaching-access.service.ts | New: current actor, scopes, object checks and reusable full-context validation |
| Backend/artemida_backend/src/modules/teaching/lookup.swagger.ts | New: documented success array envelope and error schemas using the existing response conventions |
| Backend/artemida_backend/prisma/seeds/classes-subjects.seed.mjs | New: manual development/test seed with deterministic relationships and accounts |
| Backend/artemida_backend/prisma/seeds/classes-subjects.seed.d.mts | New: typed seed result for compiled integration tests |
| Backend/artemida_backend/test/classes-subjects.e2e-spec.ts | New: 48 PostgreSQL/session/OpenAPI/HTTPS proxy tests |
| docs/frontend/classes-subjects-api.md | New: complete English integration reference and React/TanStack templates |
| docs/backend/classes-subjects-implementation.md | New: this implementation and verification report |
| docs/infrastructure/configs/nginx-artemida.conf | Extends only approved route families; forwards proxy context for the schema endpoint |
| docs/infrastructure/nginx-configuration.md | Documents lookups, deployment and Swagger prefix behavior |
| docs/backend/calendar-implementation.md | Updates the deployment allowlist example to preserve subsequent BE-012 routes |

No source files were deleted. The backend `.gitignore` and generated `tsconfig.build.tsbuildinfo` already had changes before this task. The `.gitignore` edits were preserved; build verification regenerated the tracked compiler cache. Generated Prisma client and dist output are ignored build artifacts. Graphify was queried without a rebuild; it recorded the architecture search in ignored `graphify-out/memory/` and refreshed local reflections/vocabulary.

## Database changes

No schema migration is necessary. Existing SchoolClass, Subject, StudentProfile, TeacherProfile and TeacherAssignment models already express the required relationships. The existing unique constraint on `(teacherId, classId, subjectId)` prevents duplicate contexts; existing foreign keys enforce all three references. No new indexes or lifecycle fields were introduced.

All six existing migrations deployed successfully to a fresh isolated database. `prisma migrate status` then reported the schema up to date. The existing Calendar migration regression applied the preceding schema, populated legacy records, applied its migration and confirmed preservation of existing data. Since BE-012 changes no DDL, there is no feature-specific destructive migration or reset.

The new seed is separate from the existing empty-database demo SQL. It creates one admin, three teachers (one unassigned), three students (one without a class), three classes and three subjects, with four actual assignments:

| Teacher | Class | Subject |
|---|---|---|
| teacherA | BE012:2TP | BE012:Mathematics |
| teacherA | BE012:3TP | BE012:Programming |
| teacherB | BE012:2TP | BE012:Programming |
| teacherB | BE012:4TP | BE012:English |

studentA belongs to 2TP; studentB belongs to 3TP. Fixture logins are `be012.<name>`; class/subject names are namespaced. Upserts have empty update branches, preserve existing passwords and IDs, and do not overwrite existing records. A colliding login without the fixture marker aborts the transaction. Seed relationships are deterministic; passwords are randomly generated unless a test-only password is explicitly supplied. No credential is printed or committed. Development seeds use bcrypt cost 12; cost 4 is confined to isolated test fixtures, not application password provisioning.

The seed rejects production mode. Explicit NODE_ENV=development permits the configured development database without hostname/name restrictions; test mode or an unset mode permits only loopback artemida_classes_test_* databases. Other environment modes are rejected. It also verifies the actual database name inside the transaction. The seed is not invoked during application startup or deployment. Development mode asserts that the configured URL belongs to an authorized development database; no environment flag can independently identify the physical deployment behind a URL.

## Final API contract

| External URL | Direct backend URL | Query | Success |
|---|---|---|---|
| GET /api/classes | GET /classes | None; unknown fields rejected | ClassDto[] in success envelope |
| GET /api/subjects | GET /subjects | Optional canonical positive decimal classId, maximum 2147483647 | SubjectDto[] in success envelope |

Both DTOs are `{ id: number; name: string }`. Example:

```json
{"success":true,"data":[{"id":1,"name":"2TP"}],"message":"Operation completed successfully"}
```

```json
{"success":true,"data":[{"id":1,"name":"Mathematics"}],"message":"Operation completed successfully"}
```

An empty authorized collection is HTTP 200 with `data: []`. Validation errors are 400 / VALIDATION_ERROR. Missing or invalid authentication is 401 / AUTHENTICATION_ERROR. Unsupported role or restricted account state is 403 / AUTHORIZATION_ERROR. A missing, deleted or inaccessible selected class is 404 / HTTP_404 with message `Class not found`. Unexpected errors are 500 / INTERNAL_SERVER_ERROR. The standard error envelope is `{ success: false, error: { code, message, details: [] } }`; validation details contain strings.

The optional `classId` filter keeps the requested two-endpoint contract and avoids exposing a teacher assignment matrix to students. It checks access to the selected class and restricts subjects by the same complete assignment. It never authorizes a context by combining independent lookup lists.

## Authorization matrix

| Caller | Classes | Subjects without classId | Subjects with classId |
|---|---|---|---|
| ADMIN | Non-deleted deployment catalog | Non-deleted deployment catalog | Active contexts of selected non-deleted class |
| TEACHER | Own active contexts | Own active contexts | Own active contexts within selected class |
| STUDENT | Own current non-deleted class | Active contexts in own current class | Own current class only |
| Unauthenticated | 401 | 401 | 401 |
| TESTER / PENDING / required password change | 403 | 403 | 403 |
| Blocked or deleted account | 401 | 401 | 401 |

No school/organization discriminator exists in the schema. ADMIN catalog scope is therefore deployment-wide within the current single-school model. Students receive no private teacher fields. No administrative academic-write bypass was added to the reusable teacher assignment helper.

## Swagger documentation

Tags: Classes and Subjects. Operations: GET /classes and GET /subjects. Both specify sessionCookie authentication, roles, active-account requirements, array envelopes, empty results, query restrictions, examples and error responses. Subject filtering documents same-assignment authorization.

Direct UI: `/api` or `/api/`; proxied UI: `/docs/`; JSON: `/api-json` in both configurations. Direct JSON advertises server `/`; forwarded JSON advertises `/api`. The actual HTTPS virtual-host test verified UI HTML/assets, schema availability, query rewrites, session-cookie access, expected API prefixes, Basic Auth and denied routes. This is HTTP-level UI/schema verification, not a manual browser rendering test. No live VPS was changed or tested.

## Frontend documentation

Exact path: `docs/frontend/classes-subjects-api.md`.

Includes overview, administrator boundary, role matrix, authentication, both endpoint references, exact TypeScript contracts, response/error examples, numeric-ID validation, env.API_URL/fetch templates, TanStack Query keys, dependent loading/empty/error states, selection clearing, cache isolation, future Tasks flow and limitations. The repository frontend was inspected; examples are explicitly identified as integration templates and were not inserted into frontend pages or executed as frontend tests.

## Verification results

Final verification used a dedicated PostgreSQL 18 cluster in ignored `.temp/classes-postgres`, listening on 127.0.0.1:55440. It created separate new databases for lookup API tests, Calendar API regression and legacy migration regression. No development/production database was reset. The local cluster is stopped after verification; data remains available for review.

| Check | Result | Passed | Failed | Skipped |
|---|---|---:|---:|---:|
| npm run build | Passed | — | 0 | 0 |
| tsc --noEmit --incremental false | Passed | — | 0 | 0 |
| npm run lint | Passed, 10 existing warnings in unrelated files | — | 0 | 0 |
| Prisma generate | Passed, client regenerated | — | 0 | 0 |
| Prisma validate | Passed | — | 0 | 0 |
| Fresh migration deploy and migration status | All six applied; up to date | — | 0 | 0 |
| New BE-012 PostgreSQL suite | Passed | 48 | 0 | 0 |
| Existing Calendar API suite | Passed | 56 | 0 | 0 |
| Existing Calendar migration suite | Passed | 3 | 0 | 0 |
| Unit tests (5 existing + 18 seed boundary tests) | Passed | 23 | 0 | 0 |
| Total final automated tests | Passed | 130 | 0 | 0 |
| Seed snapshot/idempotency and safety | Included in BE-012 tests; CLI also executed twice successfully | Included | 0 | 0 |
| Relational/security tests | Included in BE-012 suite, not a separate count | Included | 0 | 0 |
| Actual HTTPS Nginx configuration | Included in BE-012 and Calendar suites | Included | 0 | 0 |
| git diff --check | Passed | — | 0 | 0 |

There are no separate existing auth/user test suites beyond the available unit/Calendar infrastructure. Authentication, current user state, roles, session login and server-side expiry were exercised through the real application guards and services in the PostgreSQL HTTP tests. The test harness uses express-session MemoryStore; the production Redis-backed session bootstrap was retained and was not independently integration-tested here. Tests import compiled Nest output to preserve production decorator metadata.

The first sandboxed proxy attempt could not read temporary Nginx files; rerunning the loopback tests outside the sandbox succeeded. Earlier implementation failures were fixed before the final clean run. After correcting the initially over-restrictive seed environment guard, final e2e result: 3 suites, 107 passed, 0 failed, 0 skipped. Final unit result: 3 suites, 23 passed, 0 failed, 0 skipped. The configured shared development database was not seeded during this verification; the development branch was exercised with isolated PostgreSQL fixtures.

## Reproduction

From Backend/artemida_backend, use pre-created fresh isolated test databases and a local PostgreSQL server. Replace placeholders with your test environment values:

```powershell
$env:CLASSES_TEST_DATABASE_URL = 'postgresql://<test-user>@127.0.0.1:<port>/artemida_classes_test_api_<run>'
$env:CALENDAR_TEST_DATABASE_URL = 'postgresql://<test-user>@127.0.0.1:<port>/artemida_calendar_test_api_<run>'
$env:CALENDAR_MIGRATION_TEST_DATABASE_URL = 'postgresql://<test-user>@127.0.0.1:<port>/artemida_calendar_test_migration_<run>'
$env:CALENDAR_TEST_NGINX_BIN = '<absolute-path-to-nginx.exe>'
$env:CALENDAR_TEST_OPENSSL_BIN = '<absolute-path-to-openssl.exe>'
npm run build
npm run test:e2e
npm test
npm run lint
node node_modules/typescript/bin/tsc --noEmit --incremental false
node node_modules/prisma/build/index.js validate --config prisma7.config.ts
```

`npm run test:classes` runs only the feature suite. Without its URL, the suite visibly skips rather than touching a default database; omit the Nginx binary only if intentionally skipping the proxy test. All required environment variables were supplied for the recorded verification, so nothing was skipped.

For standalone fixtures, first generate/build the client and deploy migrations. Set NODE_ENV=development and DATABASE_URL to your authorized development database (the CLI loads .env), and optionally set BE012_SEED_PASSWORD before the first run, then run `npm run db:seed:classes`. Test-mode runs instead require a loopback artemida_classes_test_* database. Reruns preserve existing passwords. Omitting BE012_SEED_PASSWORD creates random inaccessible credentials suitable for relational fixtures; it does not print passwords. The existing demo seed and its empty-database guard are unchanged.

## Security review

- IDOR/BOLA: selected-class access is scoped in the database; nonexistent and inaccessible classes return identical 404 bodies. Student membership and the complete teacher assignment are enforced.
- Function authorization: both routes use existing authentication and role guards. Current user state is rechecked in services; TESTER, pending and required-password users receive no business data.
- Cross-teacher/class access: both class and subject predicates constrain the same assignment. The mandatory Programming-in-2TP counterexample is denied.
- Parent lifecycle: deleted assignments/classes/subjects/profiles/users and inactive teacher accounts cannot grant a teaching context. Membership transfer takes effect immediately.
- Data exposure: only numeric id/name DTOs are selected. No private teacher profile, credentials, timestamps or raw Prisma entities are returned.
- Query handling: strict canonical classId validation, supported-role checks and rejection of unknown/repeated/structured parameters. No interpolated SQL or client-supplied actor identity is used. The seed's sole raw query is a fixed database-name safety check.
- Integrity: existing composite uniqueness and foreign keys are retained and verified with PostgreSQL.
- Production safety: no startup seed hook or production credentials added; seeds refuse production mode; test runs refuse non-isolated database URLs; development seeds require explicit development mode. No live proxy modification, wildcard routing, session architecture replacement, push or commit.
- Proxy/Swagger: allowlist boundaries and both infrastructure/application authentication gates remain enforced. The Swagger forwarded-header branch selects only fixed same-origin paths, never a user-controlled host.

No unresolved critical authorization issue was found in the BE-012 scope.

## Remaining issues and dependencies

1. Original CLASS-001–005 and TASK-003 source specifications are unavailable; original requirement-by-requirement acceptance cannot be independently certified. Implementation follows the supplied BE-012 brief.
2. No organization model exists. This feature assumes one school per deployment; future multi-school use needs explicit tenancy design.
3. There is no separate curriculum model. Student subjects come from active teaching assignments; historical/curriculum access requires a future product decision.
4. TASK-003 must independently validate the complete assignment in its write transaction and handle concurrent authorization changes. It is intentionally not implemented here.
5. A deployment operator must merge/validate/reload the checked-in Nginx changes through the normal deployment process. No live deployment was requested or performed.
6. Frontend snippets are reviewed templates; full frontend integration and a Redis-backed production bootstrap test remain outside this backend feature verification.
7. Ten lint warnings and a tracked generated compiler cache predate this task. No unrelated source refactor was performed.

## Final verdict

READY FOR REVIEW
