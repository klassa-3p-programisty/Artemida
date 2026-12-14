import { parseDateKey, toDateKey } from "../calendarDates";

const MOCK_DELAY_MS = 300;
const SUBJECTS = ["Matematyka", "Język polski", "Fizyka", "Historia", "Informatyka"];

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
// planned backend response: { id, title, description, deadline, subjectName }.
export async function getMockAssignments({ from, to }) {
  await new Promise((resolve) => setTimeout(resolve, MOCK_DELAY_MS));

  const items = [];

  for (const { key, date } of iterateKeys(from, to)) {
    const day = date.getUTCDate();
    const base = Number(key.replaceAll("-", "")) * 10;
    const subject = SUBJECTS[day % SUBJECTS.length];

    if (day % 4 === 0) {
      items.push({
        id: base + 1,
        title: `Zadanie domowe: ${subject}`,
        description: "Wykonaj ćwiczenia z podręcznika i prześlij rozwiązanie.",
        deadline: `${key}T20:59:00Z`,
        subjectName: subject,
      });
    }

    // Several assignments on one day.
    if (day % 9 === 0) {
      items.push(
        {
          id: base + 2,
          title: "Kartkówka z materiału z ostatniego tygodnia",
          description: null,
          deadline: `${key}T09:00:00Z`,
          subjectName: "Matematyka",
        },
        {
          id: base + 3,
          title: "Referat",
          description: "Maksymalnie dwie strony.",
          deadline: `${key}T12:30:00Z`,
          subjectName: "Historia",
        },
        {
          id: base + 4,
          title: "Projekt grupowy",
          description: "Prezentacja na zajęciach.",
          deadline: `${key}T18:00:00Z`,
          subjectName: "Informatyka",
        },
      );
    }

    // 23:30 UTC is already the next day in Poland: checks the time zone logic.
    if (day % 11 === 0) {
      items.push({
        id: base + 5,
        title: "Praca na granicy dnia",
        description: "Termin po północy czasu polskiego.",
        deadline: `${key}T23:30:00Z`,
        subjectName: "Fizyka",
      });
    }
  }

  return items;
}
