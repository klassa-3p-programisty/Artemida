import { calendarMessages } from "../calendar.messages";
import { parseDateKey, toDateKey } from "../calendarDates";

const MOCK_DELAY_MS = 300;
const { mock } = calendarMessages;
const SUBJECTS = mock.subjects;

function* iterateKeys(from, to) {
  const start = parseDateKey(from);

  for (let offset = 0; offset < 62; offset += 1) {
    const date = new Date(Date.UTC(start.year, start.month, start.day + offset));
    const key = toDateKey(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate());
    if (key > to) return;
    yield { key, date };
  }
}

// Deterministic fake assignments for the requested range, same shape as the
// planned backend response:
// { id, title, description, deadline, subjectName, teacherName, isSubmitted }.
export async function getMockAssignments({ from, to }) {
  await new Promise((resolve) => setTimeout(resolve, MOCK_DELAY_MS));

  const todayKey = getTodayKey();
  const items = [];

  for (const { key, date } of iterateKeys(from, to)) {
    const day = date.getUTCDate();
    const base = Number(key.replaceAll("-", "")) * 10;

    if (day % 4 === 0) {
      const [title, subjectName, teacherName] = HOMEWORK[day % HOMEWORK.length];
      items.push({
        id: base + 1,
        title: mock.homework.replace("{subject}", subject),
        description: mock.instructions,
        deadline: `${key}T20:59:00Z`,
        subjectName,
        teacherName,
        isSubmitted: day % 8 === 0,
        attachments: [{ id: 1, name: "Worksheet.pdf", sizeBytes: 348160, url: null }],
      });
    }

    // Several assignments on one day.
    if (day % 9 === 0) {
      items.push(
        {
          id: base + 2,
          title: mock.quiz,
          description: null,
          deadline: `${key}T09:00:00Z`,
          subjectName: SUBJECTS[0],
        },
        {
          id: base + 3,
          title: mock.report,
          description: mock.limit,
          deadline: `${key}T12:30:00Z`,
          subjectName: SUBJECTS[3],
        },
        {
          id: base + 4,
          title: mock.project,
          description: mock.presentation,
          deadline: `${key}T18:00:00Z`,
          subjectName: SUBJECTS[4],
        },
      );
    }

    // 23:30 UTC is already the next day in Poland: checks the time zone logic.
    if (day % 11 === 0) {
      items.push({
        id: base + 5,
        title: mock.overnight,
        description: mock.midnight,
        deadline: `${key}T23:30:00Z`,
        subjectName: SUBJECTS[2],
      });
    }
  }

  return items;
}
