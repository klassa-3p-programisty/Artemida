import { CALENDAR_LOCALE } from "./calendarDates";

// Calendar-only strings. They live here (not in i18n/locales/pl.json) so this
// branch does not touch a file that other branches edit; move them into the
// shared locale once the i18n setup is merged.
export const calendarMessages = {
  title: "Kalendarz zadań",
  monthNavigationLabel: "Przełączanie miesięcy",
  previousMonth: "Poprzedni miesiąc",
  nextMonth: "Następny miesiąc",
  today: "Dzisiaj",
  gridLabel: "Terminy zadań w wybranym miesiącu",
  loading: "Ładowanie zadań…",
  error: "Nie udało się wczytać zadań.",
  forbidden: "Nie masz dostępu do kalendarza.",
  retry: "Spróbuj ponownie",
  monthListTitle: "Wszystkie zadania w tym miesiącu",
  monthEmpty: "W tym miesiącu nie ma zadań.",
  dayEmpty: "Tego dnia nie ma zadań.",
  close: "Zamknij",
  open: "Otwórz zadanie",
  more: "więcej",
};

const taskForms = new Intl.PluralRules(CALENDAR_LOCALE);
const taskWords = { one: "zadanie", few: "zadania", many: "zadań", other: "zadania" };

export function formatTaskCount(count) {
  return `${count} ${taskWords[taskForms.select(count)]}`;
}
