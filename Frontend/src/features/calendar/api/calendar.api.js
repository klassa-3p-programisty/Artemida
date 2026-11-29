import { env } from "../../../shared/api/env";
import { getMockAssignments } from "./calendar.mock";

// PROPOSED endpoint: the backend has no "assignments by period" route yet.
// Expected response (standard envelope, see docs/API_RESPONSE_STANDARD.md):
//   { success: true, data: [{ id, title, description, deadline, subjectName }] }
// `from` / `to` are inclusive "YYYY-MM-DD" dates in Europe/Warsaw.
// Kept here (not in shared/api/api.js) to avoid conflicts with auth branches.
const ASSIGNMENTS_PATH = "/assignments/calendar";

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
    throw error;
  }

  return body?.data;
}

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
    }));
}

export const CalendarApi = {
  async getAssignments({ from, to, signal }) {
    if (USE_MOCK_API) {
      return normalizeAssignments(await getMockAssignments({ from, to }));
    }

    const query = new URLSearchParams({ from, to });
    const res = await fetch(`${env.API_URL}${ASSIGNMENTS_PATH}?${query}`, {
      credentials: "include",
      signal,
    });

    return normalizeAssignments(await readEnvelope(res));
  },
};
