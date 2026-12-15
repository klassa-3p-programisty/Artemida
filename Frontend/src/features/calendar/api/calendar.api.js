import { env } from "../../../shared/api/env";
import { getDayStartIso } from "../calendarDates";
import { getMockAssignments } from "./calendar.mock";

// Real contract (docs/frontend/calendar-api.md): GET /calendar/events
//   from / to: ISO instants, interval [from, to), at most 366 days
//   data: [{ id, title, description, startAt, endAt, allDay, type, visibility, classId, ... }]
// Kept here (not in shared/api/api.js) to avoid conflicts with auth branches.
const EVENTS_PATH = "/calendar/events";

// null = show every event type. Set to "ASSIGNMENT" to show homework only.
const EVENT_TYPE_FILTER = null;

// VITE_USE_MOCK_API=true turns on fake data and needs no backend.
const USE_MOCK_API = import.meta.env.VITE_USE_MOCK_API === "true";

async function readEnvelope(res) {
  let body = null;

  try {
    body = await res.json();
  } catch {
    // Empty or non-JSON body: handled below through the status code.
  }

  if (!res.ok || body?.success === false) {
    const error = new Error(
      body?.error?.message || body?.message || `Request failed: ${res.status}`,
    );
    error.status = res.status;
    error.code = body?.error?.code;
    throw error;
  }

  return body?.data;
}

// Mock data already has the UI shape (deadline, subjectName, ...).
function normalizeAssignments(data) {
  if (!Array.isArray(data)) {
    throw new Error("Invalid calendar response");
  }

  return data
    .filter((item) => item && !Number.isNaN(Date.parse(item.deadline)))
    .map((item) => ({
      id: item.id,
      title: item.title ?? "",
      description: item.description ?? null,
      deadline: item.deadline,
      subjectName: item.subjectName ?? "",
      teacherName: item.teacherName ?? "",
      isSubmitted: item.isSubmitted === true,
      allDay: item.allDay === true,
      attachments: Array.isArray(item.attachments) ? item.attachments : [],
    }));
}

// Maps shared calendar events onto the shape the UI uses. The API has no
// subject, teacher, submission status or files: they stay empty / null and the
// panel and the modal hide those blocks.
function normalizeEvents(data) {
  if (!Array.isArray(data)) {
    throw new Error("Invalid calendar response");
  }

  return data
    .filter((item) => item && !Number.isNaN(Date.parse(item.startAt)))
    .map((item) => ({
      id: item.id,
      title: item.title ?? "",
      description: item.description ?? null,
      // TODO(team): confirm with backend whether the deadline of an
      // ASSIGNMENT is startAt or endAt.
      deadline: item.startAt,
      subjectName: "",
      teacherName: "",
      isSubmitted: null,
      allDay: item.allDay === true,
      attachments: [],
      type: item.type,
    }));
}

export const CalendarApi = {
  async getAssignments({ from, to, signal }) {
    if (USE_MOCK_API) {
      return normalizeAssignments(await getMockAssignments({ from, to }));
    }

    // `from` / `to` are inclusive "YYYY-MM-DD" days for the UI, but the API
    // wants instants and an exclusive end.
    const query = new URLSearchParams({
      from: getDayStartIso(from),
      to: getDayStartIso(to, 1),
    });

    if (EVENT_TYPE_FILTER) {
      query.set("type", EVENT_TYPE_FILTER);
    }

    const res = await fetch(`${env.API_URL}${EVENTS_PATH}?${query}`, {
      credentials: "include",
      signal,
    });

    return normalizeEvents(await readEnvelope(res));
  },
};
