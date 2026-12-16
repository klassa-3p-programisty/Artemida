import { locale, messages } from "../../i18n";

// Use the same language for calendar labels and assignment counts.
export const calendarMessages = messages.calendar;
const taskForms = new Intl.PluralRules(locale);
const taskWords = calendarMessages.taskWords;

export function formatTaskCount(count) {
  return `${count} ${taskWords[taskForms.select(count)]}`;
}
