# Classes & Subjects API (BE-012)

## Overview

These read-only lookups supply authorized choices for class and subject selectors. They support ADMIN, TEACHER and STUDENT. Authenticate with the existing `POST /api/auth/login` flow and send the `connect.sid` cookie (`credentials: "include"`). Nginx Basic Auth, where enabled, is an additional infrastructure gate and does not replace the application session. Complete the initial password change before using these endpoints.

The current schema represents one school and has no organization identifier. ADMIN scope is this deployment's non-deleted catalog. Multi-school isolation requires a separate product/schema change before sharing one database between schools.

A teaching context is one non-deleted `TeacherAssignment` connecting a teacher, class and subject. Its class, subject, teacher profile and teacher user must also be non-deleted; the teacher user must have role TEACHER, status ACTIVE and no required password change. A student needs a non-deleted current profile and class. Unassigned teachers and students without a current class receive empty lists.

Management of classes, subjects and assignments belongs to administrators. BE-012 adds no CRUD, assignment management endpoint, private teacher directory or Tasks endpoint. These read endpoints do not grant any write permission.

## API reference

Public base URL: `/api`. Nginx removes `/api` before forwarding, so direct backend URLs are `/classes` and `/subjects`. The backend does not have a global `/api` prefix. Do not send `/api/api/classes`.

### GET /api/classes

Requires a valid session and an active supported account. No query parameters are supported.

| Role | Result |
|---|---|
| ADMIN | All non-deleted classes |
| TEACHER | Classes occurring in own active teaching contexts |
| STUDENT | Own current non-deleted class, at most one |

HTTP 200:

```json
{
  "success": true,
  "data": [{ "id": 1, "name": "2TP" }],
  "message": "Operation completed successfully"
}
```

### GET /api/subjects

Requires the same authentication and account conditions.

| Query parameter | Type | Behavior |
|---|---|---|
| `classId` | Optional integer, 1–2147483647 | Select an accessible non-deleted class |

IDs are PostgreSQL signed 32-bit integers. Query values must be canonical positive decimal strings: `1` is valid; empty values, zero, negatives, decimals, exponents, whitespace, leading zeroes, arrays, repeated parameters, structured parameters and out-of-range values are rejected. Unknown query parameters are rejected. There are no `teacherId`, `userId` or `role` selectors.

| Role | Without classId | With classId |
|---|---|---|
| ADMIN | All non-deleted subjects, including unassigned ones | Subjects in active teaching contexts of the selected class |
| TEACHER | Subjects in own active contexts | Subjects in own active contexts **in that class** |
| STUDENT | Subjects with active contexts in own current class | Same, only when selecting own class |

Example: `GET /api/subjects?classId=1` returns HTTP 200:

```json
{
  "success": true,
  "data": [{ "id": 1, "name": "Mathematics" }],
  "message": "Operation completed successfully"
}
```

Teacher A assigned Mathematics in 2TP and Programming in 3TP receives Mathematics only when selecting 2TP, even if Teacher B teaches Programming in 2TP. Unfiltered subject and class lists must never be treated as permission to combine arbitrary entries.

Both endpoints return each entity once, ordered by database `name ASC`, then `id ASC`. Names use the database collation; clients should retain server ordering. Responses expose only `id` and `name`, never teacher identity, profile fields, assignment IDs or timestamps. No pagination is used for these catalog lookups. Empty authorized scopes return HTTP 200 with `data: []` and the same success message. An inaccessible selected class returns 404 rather than an empty array.

The optional `classId` contract was chosen to keep the two requested endpoints, avoid exposing assignment metadata to students, and support dependent subject selectors without downloading a context matrix.

### Error responses

Both endpoints use the existing error envelope:

```json
{
  "success": false,
  "error": {
    "code": "VALIDATION_ERROR",
    "message": "Validation failed",
    "details": ["classId must not be less than 1"]
  }
}
```

| HTTP | Code | Meaning / frontend action |
|---|---|---|
| 400 | `VALIDATION_ERROR` | Malformed or unsupported query. Show validation feedback and fix the request; `details` contains strings. |
| 401 | `AUTHENTICATION_ERROR` | Session missing/invalid/expired or blocked/deleted account. Clear session-specific cached data and return to sign-in. |
| 403 | `AUTHORIZATION_ERROR` | Unsupported role (including TESTER), PENDING status or required password change. Show access denial; route required-password users through the existing first-login flow. |
| 404 | `HTTP_404` | Selected class missing, deleted or inaccessible. Clear selected class and subject, refresh available choices. |
| 500 | `INTERNAL_SERVER_ERROR` | Show a retry notification. Server/database details are not public. |

The 404 body is always `{"success":false,"error":{"code":"HTTP_404","message":"Class not found","details":[]}}`; this prevents resource-existence disclosure. It applies to the selected-class subjects lookup. Unauthorized callers receive 401/403 before query validation or data lookup. Display empty-choice guidance for HTTP 200 `data: []`; do not treat it as an authentication error. Avoid retrying 400/401/403/404 automatically.

## Permissions matrix

| Caller | Classes | Subjects | Selected class | Management |
|---|---|---|---|---|
| ADMIN | Deployment catalog | Deployment catalog | Active contexts of accessible class | Admin boundary; CRUD outside BE-012 |
| TEACHER | Own active assignments | Own active assignments | Own subjects in that class only | No management rights granted |
| STUDENT | Current class | Current class subjects | Current class only | No management rights granted |
| Unauthenticated | 401 | 401 | 401 | Denied |
| TESTER / pending / required-password | 403 | 403 | 403 | Denied |

## TypeScript contracts

These types match the implemented response DTOs and global response envelope exactly:

```typescript
export interface ClassDto { id: number; name: string }
export interface SubjectDto { id: number; name: string }
export interface SubjectsQuery { classId?: number }
export interface ApiSuccess<T> { success: true; data: T; message: string }
export interface ApiFailure {
  success: false;
  error: { code: string; message: string; details: string[] };
}
export type ClassesResponse = ApiSuccess<ClassDto[]>;
export type SubjectsResponse = ApiSuccess<SubjectDto[]>;
```

## API integration examples

The repository frontend uses React, TanStack Query, feature folders, `env.API_URL` and fetch with session credentials. The following are integration templates aligned with those conventions; they have not been added to or executed in the frontend. The existing Calendar assignments-by-period feature is a separate API contract.

Place lookup fetching in a feature API module such as `src/features/teaching/api/lookups.ts` (adapt file extensions to the JavaScript frontend):

```typescript
import { env } from '../../../shared/api/env';

export class LookupError extends Error {
  constructor(public status: number, public code: string, message: string) {
    super(message);
  }
}
async function lookup<T>(path: string, signal?: AbortSignal): Promise<T> {
  const res = await fetch(`${env.API_URL}${path}`, {
    credentials: 'include', signal,
  });
  const body = await res.json().catch(() => null);
  if (!res.ok || body?.success !== true) {
    throw new LookupError(res.status, body?.error?.code ?? 'HTTP_ERROR',
      body?.error?.message ?? `Request failed: ${res.status}`);
  }
  return body.data;
}
export const getClasses = (signal?: AbortSignal) =>
  lookup<ClassDto[]>('/classes', signal);
export const getSubjects = (classId?: number, signal?: AbortSignal) =>
  lookup<SubjectDto[]>(`/subjects${classId === undefined ? '' :
    `?${new URLSearchParams({ classId: String(classId) })}`}`, signal);
```

Import the DTO types above into this module. Use feature-specific hooks and user-specific query keys:

```tsx
const classes = useQuery({
  queryKey: ['teaching', user.id, 'classes'],
  queryFn: ({ signal }) => getClasses(signal),
});
const subjects = useQuery({
  queryKey: ['teaching', user.id, 'subjects', classId ?? null],
  queryFn: ({ signal }) => getSubjects(classId!, signal),
  enabled: classId !== undefined,
});
// For an independent subject catalog, use ['teaching', user.id, 'subjects', 'all']
// and getSubjects(undefined, signal), without the enabled dependency.

function selectClass(next: number | undefined) {
  setClassId(next);
  setSubjectId(undefined);
}
const canSubmit = classId !== undefined && subjectId !== undefined &&
  !subjects.isFetching && !subjects.isError &&
  classes.data?.some(item => item.id === classId) &&
  subjects.data?.some(item => item.id === subjectId);

if (classes.isPending) return <p>Loading classes…</p>;
if (classes.isError) return <p role="alert">{classes.error.message}</p>;
if (!classes.data.length) return <p>No classes are currently available.</p>;
if (classId !== undefined && subjects.isPending) return <p>Loading subjects…</p>;
if (subjects.isError) return <p role="alert">{subjects.error.message}</p>;
if (classId !== undefined && !subjects.data?.length)
  return <p>No subjects are available for this class.</p>;
```

These snippets assume `useQuery`, React state setters and an authenticated `user` from the existing provider. Integrate errors with the existing authentication/error UI. Do not retain previous-class subject data via `placeholderData` in this selector. On logout/account change clear session-scoped query caches. Refetch on focus and after assignment management changes; authorization is evaluated again by the server on every request.

## Teacher task creation example

1. Fetch `/api/classes` for the logged-in teacher.
2. Select a class and clear the subject selection whenever it changes.
3. Fetch `/api/subjects?classId=<selected ID>` with a class-specific query key.
4. Enable subject selection only after that request succeeds; show loading, empty and error states.
5. Accept only a subject present in the current class response, and disable submission while that response refreshes or fails.
6. Pass the selected numeric `classId` and `subjectId` to the future Tasks integration when its contract exists. BE-012 does not define or implement that endpoint.

Frontend restrictions are for usability, not security. The future Tasks backend must independently validate the complete teacher-class-subject assignment. `TeachingModule` exports `TeachingAccessService.requireTeachingAssignment(userId, classId, subjectId, transaction?)` and `teachingAssignmentScope(...)`. Resolve the actor from the authenticated session; never accept teacher identity from the client. A future write should pass its transaction, reapply the predicate to the write and handle concurrent assignment revocation. A previous successful lookup is never enduring authorization. This helper grants no administrator academic-write bypass.

## Swagger

Tags: `Classes`, `Subjects`. Swagger UI is `/api` (direct backend) or `/docs/` (Nginx). OpenAPI JSON is `/api-json` in both configurations. Operations use backend paths `/classes` and `/subjects` and the existing `sessionCookie` security scheme. Swagger automatically selects server base `/api` for requests forwarded by the checked-in Nginx host and `/` for direct access. This keeps Try it out requests on the correct routes. The UI documents the same success envelope, array DTOs, query validation, empty lists and role/object restrictions as this page.

## Development seed

Run `npm run db:seed:classes` from `Backend/artemida_backend` after generating/building the Prisma client and applying migrations. The command loads `.env` and respects existing process environment variables. With `NODE_ENV=development`, it uses the configured `DATABASE_URL`, including a remote development database or an ordinary database name. It never resets the database and preserves existing fixture passwords and records.

Set `BE012_SEED_PASSWORD` before the first run if you need to sign in as the new `be012.admin`, `be012.teacherA`, `be012.teacherB`, `be012.unassigned`, `be012.studentA`, `be012.studentB` or `be012.noClass` accounts. Without this variable, the seed uses a random unprinted password. Re-running does not change existing passwords. Development passwords use bcrypt cost 12.

The seed is disabled when `NODE_ENV=production`. In test mode (or without NODE_ENV), only loopback databases named `artemida_classes_test_*` are allowed; these isolated fixtures use bcrypt cost 4. Other environment modes are rejected. Development mode is an explicit environment assertion: ensure its DATABASE_URL points to your authorized development database. The seed checks that the actual database name matches the URL.

## Important limitations

- No administrative CRUD, assignments listing, Tasks creation or unrelated frontend pages are added.
- Source documents for CLASS-001–005 and TASK-003 were not present; their original acceptance criteria cannot be independently verified. The attached BE-012 brief and existing schema/access-control documentation guided this implementation.
- No organization model exists. All current deployment records are in one school scope.
- Deleted or inactive teacher contexts do not supply student subjects. There is no separate curriculum model; a future curriculum or historical access policy needs product agreement.
- Existing session infrastructure is retained; expiry is handled by the session store. No new JWT/session table mechanism is introduced.
- TASK-003 must perform transaction-safe full-context authorization independently of selector requests.
- Test-mode seeds are restricted to loopback databases named `artemida_classes_test_*`; development mode also supports the configured development database. These fixtures are not production provisioning or a replacement for the existing guarded demo seed.
