// Pure date helpers for the calendar. No React, no Vite-only APIs, so they can
// be unit-tested with `node --test`.

import { locale as CALENDAR_LOCALE } from "../../i18n/locale.js";
// Same zone the dashboard uses for deadlines. A deadline belongs to the
// calendar day it falls on in this zone, not in the browser's zone.
export const CALENDAR_TIME_ZONE = "Europe/Warsaw";

const DAYS_IN_WEEK = 7;
const MONDAY_FIRST_OFFSET = 6;

function formatter(options, timeZone) {
  return new Intl.DateTimeFormat(CALENDAR_LOCALE, { ...options, timeZone });
}

const dateKeyFormatter = new Intl.DateTimeFormat("en-US", {
  timeZone: CALENDAR_TIME_ZONE,
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
});

// Formatters for calendar days (built from a "YYYY-MM-DD" key, so UTC).
const monthTitleFormatter = formatter({ month: "long", year: "numeric" }, "UTC");
const dayTitleFormatter = formatter(
  { weekday: "long", month: "long", day: "numeric", year: "numeric" },
  "UTC",
);

// Formatters for deadlines (real instants, shown in the calendar time zone).
const panelDayFormatter = formatter(
  { weekday: "long", month: "short", day: "numeric" },
  CALENDAR_TIME_ZONE,
);
const dateRowFormatter = formatter(
  { weekday: "short", month: "short", day: "numeric", year: "numeric" },
  CALENDAR_TIME_ZONE,
);
const deadlineFormatter = formatter(
  { month: "short", day: "numeric", hour: "numeric", minute: "2-digit" },
  CALENDAR_TIME_ZONE,
);
const timeFormatter = formatter({ hour: "numeric", minute: "2-digit" }, CALENDAR_TIME_ZONE);
const dueFormatter = formatter(
  { weekday: "short", month: "short", day: "numeric", hour: "numeric", minute: "2-digit" },
  CALENDAR_TIME_ZONE,
);
const dueDateFormatter = formatter(
  { weekday: "short", month: "short", day: "numeric" },
  CALENDAR_TIME_ZONE,
);

function pad(value) {
  return String(value).padStart(2, "0");
}

// month is zero-based, like in Date.
export function toDateKey(year, month, day) {
  return `${year}-${pad(month + 1)}-${pad(day)}`;
}

export function parseDateKey(key) {
  const [year, month, day] = key.split("-").map(Number);
  return { year, month: month - 1, day };
}

// "YYYY-MM-DD" of an instant in the calendar time zone.
export function getDateKeyInZone(value) {
  const parts = dateKeyFormatter.formatToParts(new Date(value));
  const pick = (type) => parts.find((part) => part.type === type).value;
  return `${pick("year")}-${pick("month")}-${pick("day")}`;
}

export function getTodayKey() {
  return getDateKeyInZone(new Date());
}

export function getMonthFromKey(key) {
  const { year, month } = parseDateKey(key);
  return { year, month };
}

// Moves across year boundaries in both directions (Dec -> Jan, Jan -> Dec).
export function shiftMonth({ year, month }, delta) {
  const total = year * 12 + month + delta;
  const nextYear = Math.floor(total / 12);
  return { year: nextYear, month: total - nextYear * 12 };
}

export function isKeyInMonth(key, { year, month }) {
  return key.startsWith(`${year}-${pad(month + 1)}-`);
}

// Only the weeks that contain days of the month (4 to 6 rows), weeks start on
// Monday. UTC arithmetic keeps the grid independent of the browser's time
// zone and DST changes.
export function buildMonthGrid({ year, month }) {
  const firstWeekday = new Date(Date.UTC(year, month, 1)).getUTCDay();
  const offset = (firstWeekday + MONDAY_FIRST_OFFSET) % DAYS_IN_WEEK;
  const daysInMonth = new Date(Date.UTC(year, month + 1, 0)).getUTCDate();
  const weeks = Math.ceil((offset + daysInMonth) / DAYS_IN_WEEK);
  const cells = [];

  for (let index = 0; index < weeks * DAYS_IN_WEEK; index += 1) {
    const date = new Date(Date.UTC(year, month, 1 - offset + index));
    cells.push({
      key: toDateKey(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate()),
      day: date.getUTCDate(),
      isCurrentMonth: date.getUTCMonth() === month,
    });
  }

  return cells;
}

// Offset of a time zone from UTC at a given instant, in milliseconds.
function getZoneOffsetMs(utcMs, timeZone) {
  const parts = Object.fromEntries(
    new Intl.DateTimeFormat("en-US", {
      timeZone,
      hourCycle: "h23",
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
      hour: "2-digit",
      minute: "2-digit",
      second: "2-digit",
    })
      .formatToParts(new Date(utcMs))
      .map((part) => [part.type, part.value]),
  );

  return (
    Date.UTC(
      Number(parts.year),
      Number(parts.month) - 1,
      Number(parts.day),
      Number(parts.hour),
      Number(parts.minute),
      Number(parts.second),
    ) - utcMs
  );
}

// ISO instant of the midnight that starts a "YYYY-MM-DD" day in the calendar
// time zone (DST-safe). dayShift = 1 gives the start of the next day, i.e. the
// exclusive end of a range whose last day is `key`.
export function getDayStartIso(key, dayShift = 0) {
  const { year, month, day } = parseDateKey(key);
  const guess = Date.UTC(year, month, day + dayShift);
  const first = guess - getZoneOffsetMs(guess, CALENDAR_TIME_ZONE);

  return new Date(guess - getZoneOffsetMs(first, CALENDAR_TIME_ZONE)).toISOString();
}

export function getGridRange(cells) {
  return { from: cells[0].key, to: cells[cells.length - 1].key };
}

export function sortByDeadline(assignments) {
  return [...assignments].sort((a, b) => Date.parse(a.deadline) - Date.parse(b.deadline));
}

// { "2026-11-29": [assignment, ...] }, each day sorted by deadline.
export function groupByDateKey(assignments) {
  const groups = {};

  for (const assignment of sortByDeadline(assignments)) {
    const key = getDateKeyInZone(assignment.deadline);
    (groups[key] ??= []).push(assignment);
  }

  return groups;
}

// "done" (submitted), "today" (due today), "overdue" (past, not submitted),
// "upcoming" (future). Drives the chip and badge colors.
export function getAssignmentTone(assignment, todayKey) {
  if (assignment.isSubmitted) return "done";

  const dayKey = getDateKeyInZone(assignment.deadline);
  if (dayKey === todayKey) return "today";
  return dayKey < todayKey ? "overdue" : "upcoming";
}

export function formatMonthTitle({ year, month }) {
  return monthTitleFormatter.format(new Date(Date.UTC(year, month, 1)));
}

// "Friday, September 18, 2026"
export function formatDayTitle(key) {
  const { year, month, day } = parseDateKey(key);
  return dayTitleFormatter.format(new Date(Date.UTC(year, month, day)));
}

// "Friday, Sep 18"
export function formatPanelDay(value) {
  return panelDayFormatter.format(new Date(value));
}

// "Fri, Sep 18, 2026"
export function formatDateRow(value) {
  return dateRowFormatter.format(new Date(value));
}

// "Sep 18, 4:00 PM"
export function formatDeadline(value) {
  return deadlineFormatter.format(new Date(value));
}

// "4:00 PM"
export function formatTime(value) {
  return timeFormatter.format(new Date(value));
}

// "Today, 4:00 PM" or "Fri, Sep 18, 4:00 PM". All-day events have no time:
// "Today" or "Fri, Sep 18".
export function formatDueLabel(value, todayKey, { allDay = false } = {}) {
  const isToday = getDateKeyInZone(value) === todayKey;

  if (allDay) {
    return isToday ? "Today" : dueDateFormatter.format(new Date(value));
  }

  return isToday ? `Today, ${formatTime(value)}` : dueFormatter.format(new Date(value));
}

// Monday-first weekday names; 2024-01-01 is a Monday.
export function getWeekdayLabels() {
  const short = formatter({ weekday: "short" }, "UTC");
  const long = formatter({ weekday: "long" }, "UTC");

  return Array.from({ length: DAYS_IN_WEEK }, (_, index) => {
    const date = new Date(Date.UTC(2024, 0, 1 + index));
    return { short: short.format(date), long: long.format(date) };
  });
}
