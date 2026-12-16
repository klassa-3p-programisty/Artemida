import { getTodayKey, parseDateKey, toDateKey } from "../calendarDates";

const MOCK_DELAY_MS = 300;

// [title, subject, teacher]
const HOMEWORK = [
  ["Short quiz", "Mathematics", "Marian Nowak"],
  ["Cell structure test", "Biology", "Anna Kowalska"],
  ["Essay: causes of the war", "History", "Ewa Maj"],
  ["Lab report", "Physics", "Piotr Zieliński"],
  ["Reading journal", "English", "Tomasz Lis"],
];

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
        title,
        description: "Complete the tasks from the textbook and upload your solution.",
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
          title: "Vocabulary quiz",
          description: null,
          deadline: `${key}T09:00:00Z`,
          subjectName: "English",
          teacherName: "Tomasz Lis",
          isSubmitted: false,
        },
        {
          id: base + 3,
          title: "Short presentation",
          description: "Maximum five slides.",
          deadline: `${key}T12:30:00Z`,
          subjectName: "History",
          teacherName: "Ewa Maj",
          isSubmitted: false,
        },
        {
          id: base + 4,
          title: "Group project",
          description: "Present your results in class.",
          deadline: `${key}T18:00:00Z`,
          subjectName: "Computer Science",
          teacherName: "Piotr Zieliński",
          isSubmitted: false,
        },
      );
    }

    // 23:30 UTC is already the next day in Poland: checks the time zone logic.
    if (day % 11 === 0) {
      items.push({
        id: base + 5,
        title: "Late deadline",
        description: "Due after midnight Polish time.",
        deadline: `${key}T23:30:00Z`,
        subjectName: "Physics",
        teacherName: "Piotr Zieliński",
        isSubmitted: false,
      });
    }

    // Always one assignment due today, to see the "Due today" card.
    if (key === todayKey) {
      items.push({
        id: base + 6,
        title: "Quadratic equations — worksheet 4",
        description:
          "Solve all ten equations and show your steps. Attach a clear scan or photo of your work.",
        deadline: `${key}T15:00:00Z`,
        subjectName: "Mathematics",
        teacherName: "Marian Nowak",
        isSubmitted: false,
        attachments: [{ id: 1, name: "Worksheet_4_quadratics.pdf", sizeBytes: 348160, url: null }],
      });
    }
  }

  return items;
}
