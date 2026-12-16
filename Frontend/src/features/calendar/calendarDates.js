// Pure date helpers for the calendar. No React, no Vite-only APIs, so they can
// be unit-tested with `node --test`.

import { locale as CALENDAR_LOCALE } from "../../i18n/locale.js";
// Same zone the dashboard uses for deadlines. A deadline belongs to the
// calendar day it falls on in this zone, not in the browser's zone.
export const CALENDAR_TIME_ZONE = "Europe/Warsaw";

const DAYS_IN_WEEK = 7;
const WEEKS_IN_GRID = 6;
const MONDAY_FIRST_OFFSET = 6;

const dateKeyFormatter = new Intl.DateTimeFormat("en-US", {
  timeZone: CALENDAR_TIME_ZONE,
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
});

const monthTitleFormatter = new Intl.DateTimeFormat(CALENDAR_LOCALE, {
  month: "long",
  year: "numeric",
  timeZone: "UTC",
});

const dayTitleFormatter = new Intl.DateTimeFormat(CALENDAR_LOCALE, {
  weekday: "long",
  day: "numeric",
  month: "long",
  year: "numeric",
  timeZone: "UTC",
});

const deadlineFormatter = new Intl.DateTimeFormat(CALENDAR_LOCALE, {
  day: "numeric",
  month: "long",
  hour: "2-digit",
  minute: "2-digit",
  timeZone: CALENDAR_TIME_ZONE,
});

const timeFormatter = new Intl.DateTimeFormat(CALENDAR_LOCALE, {
  hour: "2-digit",
  minute: "2-digit",
  timeZone: CALENDAR_TIME_ZONE,
});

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

// Always 6 weeks x 7 days, weeks start on Monday. UTC arithmetic keeps the
// grid independent of the browser's time zone and DST changes.
export function buildMonthGrid({ year, month }) {
  const firstWeekday = new Date(Date.UTC(year, month, 1)).getUTCDay();
  const offset = (firstWeekday + MONDAY_FIRST_OFFSET) % DAYS_IN_WEEK;
  const cells = [];

  for (let index = 0; index < DAYS_IN_WEEK * WEEKS_IN_GRID; index += 1) {
    const date = new Date(Date.UTC(year, month, 1 - offset + index));
    cells.push({
      key: toDateKey(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate()),
      day: date.getUTCDate(),
      isCurrentMonth: date.getUTCMonth() === month,
    });
  }

  return cells;
}

export function getGridRange(cells) {
  return { from: cells[0].key, to: cells[cells.length - 1].key };
}

function byDeadline(a, b) {
  return Date.parse(a.deadline) - Date.parse(b.deadline);
}

export function sortByDeadline(assignments) {
  return [...assignments].sort(byDeadline);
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

export function formatMonthTitle({ year, month }) {
  return monthTitleFormatter.format(new Date(Date.UTC(year, month, 1)));
}

export function formatDayTitle(key) {
  const { year, month, day } = parseDateKey(key);
  return dayTitleFormatter.format(new Date(Date.UTC(year, month, day)));
}

export function formatDeadline(value) {
  return deadlineFormatter.format(new Date(value));
}

export function formatTime(value) {
  return timeFormatter.format(new Date(value));
}

// Monday-first weekday names; 2024-01-01 is a Monday.
export function getWeekdayLabels() {
  const short = new Intl.DateTimeFormat(CALENDAR_LOCALE, { weekday: "short", timeZone: "UTC" });
  const long = new Intl.DateTimeFormat(CALENDAR_LOCALE, { weekday: "long", timeZone: "UTC" });

  return Array.from({ length: DAYS_IN_WEEK }, (_, index) => {
    const date = new Date(Date.UTC(2024, 0, 1 + index));
    return { short: short.format(date), long: long.format(date) };
  });
}
