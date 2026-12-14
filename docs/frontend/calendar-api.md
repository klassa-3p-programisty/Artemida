# Calendar API integration

This document describes the shared Calendar API. It supports school-wide and class events; it does not implement a frontend calendar. The endpoint paths below are relative to the backend base URL.

## Connection and authentication

Use the existing `env.API_URL` from `Frontend/src/shared/api/env.js`. It reads `VITE_BACKEND_URL`, defaults to `/api`, and strips trailing slashes. Thus a browser request is normally `/api/calendar/events`; a direct local backend request is `http://localhost:3000/calendar/events`. The backend has no global `/api` prefix; the deployment proxy provides it. Follow the existing proxy setup in [remote-backend-workflow.md](remote-backend-workflow.md).

| Resource | Direct backend (default local port) | Hosted Nginx proxy |
|---|---|---|
| Swagger UI | `http://localhost:3000/api` | `https://artemida.mooo.com/docs/` |
| OpenAPI JSON | `http://localhost:3000/api-json` | `https://artemida.mooo.com/api-json` |

These paths match `SwaggerModule.setup('api', ...)` and the checked-in Nginx configuration. Replace the host/port for your environment. The hosted URLs require the infrastructure Basic Auth credentials. `/docs` redirects to `/docs/`; `/api/api` is not a Swagger route. Vite proxies `/api` only, so open hosted Swagger/schema URLs on the backend host, not on the Vite origin. The Calendar route must be enabled in the restricted Nginx allowlist before browser integration; `/api/calendar/events` is rewritten to backend `/calendar/events`. URL and route behavior is verified with isolated local Nginx and the application; the live VPS was not inspected or changed.

Sign in using `POST /auth/login` with `{ login, password }`. The server sets the HTTP-only `connect.sid` session cookie, stored server-side in Redis. Send `credentials: 'include'` on every request. Do not read the cookie in JavaScript, supply a bearer token, or send an author/user/role in calendar input. Use `/auth/me` to restore the current account and `/auth/logout` to end the session. Pending accounts must first complete `/auth/change-password`.

Use the same-origin proxy in development. Its Nginx Basic Auth challenge is separate from application authentication; `401` with `WWW-Authenticate: Basic ...` means the development access gate failed. Proxy credentials belong in the proxy environment, never browser code. Direct cross-origin use requires an origin allowed by backend CORS and cookies that the browser will send; production cookies require HTTPS and use `SameSite=Lax`.

| Method | Path | Success data |
|---|---|---|
| GET | `/calendar/events?from=...&to=...` | 200, `CalendarEvent[]` |
| GET | `/calendar/events/:id` | 200, `CalendarEvent` |
| POST | `/calendar/events` | 201, `CalendarEvent` |
| PATCH | `/calendar/events/:id` | 200, `CalendarEvent` |
| DELETE | `/calendar/events/:id` | 204, empty body |

| Role | View | Create | Update/delete |
|---|---|---|---|
| ADMIN | All shared events | SCHOOL or CLASS | Any shared event |
| TEACHER | SCHOOL and active assigned classes | CLASS in active assigned classes | Own CLASS events, with current access to both original and resulting classes |
| STUDENT | SCHOOL and current active class | Denied | Denied |
| TESTER | Denied | Denied | Denied |

Blocked/deleted accounts receive 401. Pending accounts and accounts requiring a password change receive 403. A student without an active class/profile and a teacher without an active teaching assignment still see SCHOOL events. Ownership alone grants no class access. Soft-deleted classes, profiles, assignments and teaching subjects do not grant access. ADMIN may still read/delete shared events for a deleted class, but create/update must target an active class.

The legacy table contained `PERSONAL`/`SCHOOL` records with no reliable shared access scope. Migration preserves their original values/timestamps under `legacyType` and `LEGACY_PRIVATE`; these records are excluded from **all** shared-calendar endpoints, including ADMIN. There is no automatic publication or legacy-personal CRUD endpoint. A separate reviewed migration would be needed to publish selected old data. Assignment groups are task-specific and are not calendar groups; `groupId` is unsupported and rejected.

## TypeScript contracts

These are wire types: every timestamp is an ISO 8601 UTC string in responses, not a JavaScript `Date`.

```ts
export type CalendarEventType =
  | 'LESSON' | 'EXAM' | 'ASSIGNMENT' | 'MEETING' | 'HOLIDAY' | 'OTHER';
export type CalendarEventVisibility = 'SCHOOL' | 'CLASS';

export interface CalendarEvent {
  id: number;
  title: string;
  description: string | null;
  startAt: string;
  endAt: string;
  allDay: boolean;
  type: CalendarEventType;
  visibility: CalendarEventVisibility;
  classId: number | null;
  createdById: number;
  createdAt: string;
  updatedAt: string;
}

export interface CreateCalendarEventDto {
  title: string;
  description?: string | null;
  startAt: string;
  endAt: string;
  allDay?: boolean; // defaults to false
  type: CalendarEventType;
  visibility: CalendarEventVisibility;
  classId?: number | null;
}
export type UpdateCalendarEventDto = Partial<CreateCalendarEventDto>;
export interface CalendarEventsQuery {
  from: string;
  to: string;
  type?: CalendarEventType;
  classId?: number;
}
export interface ApiSuccess<T> {
  success: true;
  data: T;
  message: string;
}
export interface ApiErrorResponse {
  success: false;
  error: {
    code: string;
    message: string;
    details: string[];
  };
}
export type CalendarEventsResponse = ApiSuccess<CalendarEvent[]>;
export type CalendarEventResponse = ApiSuccess<CalendarEvent>;
export type DeleteCalendarEventResponse = void; // 204 has no JSON envelope
```

Validation rules:

- `title` is trimmed and must contain 1–160 UTF-16 code units; `description` permits null or up to 5,000 units. Empty description is permitted.
- Required creation fields are `title`, `startAt`, `endAt`, `type`, `visibility`. IDs must be positive 32-bit integers. Body IDs are JSON numbers, not numeric strings. Query class IDs are parsed from URL strings.
- Timestamps require a four-digit year (0001–9999), full date/time with seconds, at most three fractional digits, and `Z` or an explicit `±HH:MM` offset. Date-only strings and timezone-free times are rejected. `startAt < endAt`.
- CLASS requires a valid, accessible `classId`. SCHOOL requires it to be omitted or null. On PATCH, omitted fields retain their existing values. To change CLASS to SCHOOL, ADMIN must send `{ visibility: 'SCHOOL', classId: null }`. Changing SCHOOL to CLASS requires a class ID in the same request.
- PATCH validates the complete merged state. Changing just `startAt` can fail against the existing end. Null is accepted only for `description` and `classId`; clearing `classId` while retaining CLASS fails. `{}` is accepted and retains event content.
- `allDay` defaults to false only on creation. PATCH has no default: a title-only update retains an existing `allDay: true` value.
- Only documented properties are accepted. `id`, `createdById`, `createdAt`, `updatedAt`, `deletedAt`, `userId`, `role`, legacy fields and `groupId` are rejected.
- `from` and `to` are mandatory; `from < to` with a maximum elapsed interval of 366 × 24 hours. Split larger requests into adjacent windows and deduplicate by ID because long events can overlap both windows.

The list interval is half-open `[from,to)`. An event overlaps when `startAt < to && endAt > from`. This includes ongoing events starting before `from`, and excludes events ending exactly at `from` or starting exactly at `to`. Results sort by `startAt ASC, id ASC`. There is no pagination or automatic truncation. No matches returns an empty array, never 404. `type` narrows the allowed events; `classId` returns only that class's events and excludes SCHOOL events. An unknown/inaccessible/deleted class filter returns 404 even if there are no events.

Example success:

```json
{
  "success": true,
  "data": {
    "id": 42,
    "title": "Mathematics exam",
    "description": "Bring a calculator.",
    "startAt": "2026-12-15T09:00:00.000Z",
    "endAt": "2026-12-15T10:00:00.000Z",
    "allDay": false,
    "type": "EXAM",
    "visibility": "CLASS",
    "classId": 1,
    "createdById": 7,
    "createdAt": "2026-12-14T09:00:00.000Z",
    "updatedAt": "2026-12-14T09:00:00.000Z"
  },
  "message": "Operation completed successfully"
}
```

## HTTP client and request examples

The existing frontend auth client uses `fetch`, `env.API_URL`, credentials, and envelope unwrapping. Its response reader is private to the auth module, so the following standalone typed adapter follows those conventions. It is documentation only; no frontend files were modified. Adjust the import path for the file in which you place it.

```ts
import { env } from '../../../shared/api/env';
// Import the contracts above from your calendar contracts file.

export class CalendarApiError extends Error {
  constructor(
    public status: number,
    public code: string,
    message: string,
    public details: string[] = [],
  ) { super(message); }
}

async function calendarRequest<T>(path: string, init: RequestInit = {}): Promise<T> {
  const res = await fetch(`${env.API_URL}/calendar/events${path}`, {
    ...init,
    credentials: 'include',
    headers: { ...(init.body ? { 'Content-Type': 'application/json' } : {}), ...init.headers },
  });
  if (res.status === 401 && res.headers.get('www-authenticate')?.toLowerCase().startsWith('basic')) {
    throw new CalendarApiError(401, 'BASIC_AUTH_REQUIRED', 'Development proxy authentication failed');
  }
  if (res.status === 204) return undefined as T;
  let payload: ApiSuccess<T> | ApiErrorResponse;
  try { payload = await res.json(); }
  catch { throw new CalendarApiError(res.status, 'INVALID_RESPONSE', 'Invalid API response'); }
  if (!payload.success) {
    throw new CalendarApiError(res.status, payload.error.code, payload.error.message, payload.error.details);
  }
  if (!res.ok) throw new CalendarApiError(res.status, 'HTTP_ERROR', 'Calendar request failed');
  return payload.data;
}

export const CalendarApi = {
  list(query: CalendarEventsQuery, signal?: AbortSignal) {
    const params = new URLSearchParams({ from: query.from, to: query.to });
    if (query.type !== undefined) params.set('type', query.type);
    if (query.classId !== undefined) params.set('classId', String(query.classId));
    return calendarRequest<CalendarEvent[]>(`?${params}`, { signal });
  },
  get(id: number, signal?: AbortSignal) {
    return calendarRequest<CalendarEvent>(`/${id}`, { signal });
  },
  create(dto: CreateCalendarEventDto) {
    return calendarRequest<CalendarEvent>('', { method: 'POST', body: JSON.stringify(dto) });
  },
  update(id: number, dto: UpdateCalendarEventDto) {
    return calendarRequest<CalendarEvent>(`/${id}`, { method: 'PATCH', body: JSON.stringify(dto) });
  },
  delete(id: number) {
    return calendarRequest<void>(`/${id}`, { method: 'DELETE' });
  },
};

// UTC month. For a local calendar month, use local Date constructors instead (see below).
const month = await CalendarApi.list({
  from: new Date(Date.UTC(2026, 11, 1)).toISOString(),
  to: new Date(Date.UTC(2027, 0, 1)).toISOString(),
});
// Monday through the following Monday, exclusive.
const week = await CalendarApi.list({
  from: '2026-12-14T00:00:00Z', to: '2026-12-21T00:00:00Z',
});
const exams = await CalendarApi.list({
  from: '2026-12-01T00:00:00Z', to: '2027-01-01T00:00:00Z', type: 'EXAM',
});
const selected = await CalendarApi.get(42);
const created = await CalendarApi.create({
  title: 'Mathematics exam', type: 'EXAM', visibility: 'CLASS', classId: 1,
  startAt: '2026-12-15T09:00:00Z', endAt: '2026-12-15T10:00:00Z',
});
const updated = await CalendarApi.update(created.id, {
  startAt: '2026-12-16T09:00:00Z', endAt: '2026-12-16T10:00:00Z',
});
await CalendarApi.delete(updated.id); // Do not call res.json() on 204.
```

## TanStack React Query

Follow the existing `useQuery`, `useMutation`, `useQueryClient` pattern in `features/auth/hooks/useAuth.jsx`. Include the authenticated user ID in keys; query keys partition cached data but do not grant backend access. Include every range/filter so distinct views cannot reuse the wrong data. Normalize timestamps to `toISOString()` before building keys.

```ts
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';

const calendarKeys = {
  all: ['calendar'] as const,
  user: (userId: number) => ['calendar', userId] as const,
  list: (userId: number, query: CalendarEventsQuery) => ['calendar', userId, 'events', query] as const,
  detail: (userId: number, id: number) => ['calendar', userId, 'event', id] as const,
};
const retry = (failures: number, error: Error) =>
  failures < 2 && (!(error instanceof CalendarApiError) || error.status >= 500);

export function useCalendarEvents(userId: number, query: CalendarEventsQuery) {
  return useQuery({
    queryKey: calendarKeys.list(userId, query),
    queryFn: ({ signal }) => CalendarApi.list(query, signal),
    enabled: userId > 0 && Boolean(query.from && query.to),
    retry,
    staleTime: 30_000,
  });
}
export function useCalendarEvent(userId: number, id: number) {
  return useQuery({
    queryKey: calendarKeys.detail(userId, id),
    queryFn: ({ signal }) => CalendarApi.get(id, signal),
    enabled: userId > 0 && id > 0,
    retry,
  });
}
export function useCreateCalendarEvent(userId: number) {
  const client = useQueryClient();
  return useMutation({
    mutationFn: CalendarApi.create,
    onSuccess: async () => { await client.invalidateQueries({ queryKey: calendarKeys.user(userId) }); },
  });
}
export function useUpdateCalendarEvent(userId: number) {
  const client = useQueryClient();
  return useMutation({
    mutationFn: ({ id, dto }: { id: number; dto: UpdateCalendarEventDto }) => CalendarApi.update(id, dto),
    onSuccess: async () => { await client.invalidateQueries({ queryKey: calendarKeys.user(userId) }); },
  });
}
export function useDeleteCalendarEvent(userId: number) {
  const client = useQueryClient();
  return useMutation({
    mutationFn: CalendarApi.delete,
    onSuccess: async (_result, id) => {
      await client.cancelQueries({ queryKey: calendarKeys.detail(userId, id) });
      client.removeQueries({ queryKey: calendarKeys.detail(userId, id), exact: true });
      await client.invalidateQueries({ queryKey: calendarKeys.user(userId) });
    },
  });
}
```

Invalidate all cached ranges after mutations because an edit may change a range, type or class. Disable submission while a mutation is pending. Avoid optimistic permission changes; refetch server results. Existing logout logic removes non-auth queries; preserve that behavior. Clear calendar caches on account switching, revoked access, 401/403 or detected class changes, and refetch after session restoration. Other users' changes are observed on refetch/focus; there is no realtime feed. A 409 invites an explicit refetch/retry, not endless mutation retries.

Example authorization handling (inside a hook/component with access to the query client):

```ts
try {
  await CalendarApi.update(42, { title: 'Revised exam' });
} catch (error) {
  if (!(error instanceof CalendarApiError)) throw error;
  if (error.code === 'BASIC_AUTH_REQUIRED') {
    // Show proxy onboarding help; application login cannot fix this challenge.
  } else if (error.status === 401) {
    // Clear protected query caches and send the user to login.
  } else if (error.status === 403) {
    // Refetch the session, clear calendar caches, show access denied or password-change flow.
  } else if (error.status === 404) {
    // Close the event editor and refetch: missing and inaccessible are indistinguishable.
  } else if (error.status === 400) {
    // Show error.message and validation details; preserve the draft for correction.
  } else if (error.status === 409) {
    // Refetch before asking the user to retry; another request changed calendar state.
  } else {
    // Show a retry action; preserve the current view/draft.
  }
}
```

DTO errors use `{ success: false, error: { code: 'VALIDATION_ERROR', message: 'Validation failed', details: ['title must be longer than or equal to 1 characters'] } }`. State/range validation uses `HTTP_400` and empty details. Other codes are `AUTHENTICATION_ERROR` (401), `AUTHORIZATION_ERROR` (403), `HTTP_404`, `HTTP_409`, `INTERNAL_SERVER_ERROR` (500). Never display internal server diagnostics; the API does not expose database exceptions.

## Calendar UI and timezone behavior

Timed events represent instants. Convert local form values to UTC with `Date.toISOString()` before sending. Display them with `new Date(event.startAt)` and the selected local timezone; never append `Z` to a timezone-free local form string, since that changes the instant. For a browser-local month use `new Date(year, monthIndex, 1).toISOString()` and `new Date(year, monthIndex + 1, 1).toISOString()`. Use calendar date arithmetic for local weeks (`setDate(getDate() + 7)`) so daylight-saving transitions are respected. For a selected school timezone different from the browser, convert the boundaries using the application's timezone utility before sending; do not assume a fixed UTC offset throughout the year.

All-day events represent date ranges using midnight **UTC** boundaries. For December 24–26 inclusive, send `allDay: true`, `startAt: '2026-12-24T00:00:00Z'`, `endAt: '2026-12-27T00:00:00Z'`. The end is the first excluded day. Render the `YYYY-MM-DD` parts directly as dates rather than converting midnight UTC to local time. If the widget accepts date-only all-day values, use `event.startAt.slice(0, 10)` / `event.endAt.slice(0, 10)`. A one-day event ends at the next midnight; zero-duration all-day events are invalid. Multi-day timed events span actual instants and may be clipped to the visible window by the UI. Do not mutate their stored boundaries to match the view.

If the UI mixes local timed boundaries and UTC date-based all-day entries, request a window covering both sets of boundaries (earliest start and latest end), then clip/filter for display according to each event's semantics. This avoids dropping an all-day event at a timezone-shifted window edge. Extending the request must still respect the 366-day limit.

Show a loading indicator for the initial query and a separate subtle fetching state for background refresh. An empty successful array means “No events in this period.” For failure, distinguish expired login, denied access, invalid range, missing event and server/network errors. Keep the last successful view only while the same authenticated user retains access; do not retain another account's events during navigation or logout. Provide a retry action for transient read failures.

Students get read-only controls. Teachers can select only assigned classes, never school-wide visibility; show edit/delete only for their own CLASS events. ADMIN gets school/class and all shared-event edit controls. The calendar response contains no `canEdit` field or class directory; use the authenticated session and class data already supplied by the application's authorized class flow. This API does not introduce a class-list endpoint. If the UI has no reliable class-assignment data, hide creation controls until it does. Backend checks remain authoritative, including after assignment removal while a dialog is open.

Requests whose transaction starts after access revocation commits are denied. A transaction already in flight may serialize before the revocation and complete successfully. If PostgreSQL detects a serialization conflict, the backend retries the entire operation and resolves permissions again; revoked class access then returns 404. Treat the response as authoritative and refresh after permission changes. The API does not promise cancellation of every request already in flight.

Recurring events, external synchronization, notifications, personal-calendar CRUD and group calendars are outside this API. Deletes are soft deletes; no restore endpoint is provided.
