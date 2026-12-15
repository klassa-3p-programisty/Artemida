// Run with: node --test src/features/calendar/calendarDates.test.js
import test from "node:test";
import assert from "node:assert/strict";

import {
  buildMonthGrid,
  formatDateRow,
  formatDayTitle,
  formatDueLabel,
  formatMonthTitle,
  formatPanelDay,
  formatTime,
  getAssignmentTone,
  getDateKeyInZone,
  getDayStartIso,
  getGridRange,
  getWeekdayLabels,
  groupByDateKey,
  isKeyInMonth,
  shiftMonth,
} from "./calendarDates.js";

test("shiftMonth crosses year boundaries in both directions", () => {
  assert.deepEqual(shiftMonth({ year: 2026, month: 11 }, 1), { year: 2027, month: 0 });
  assert.deepEqual(shiftMonth({ year: 2027, month: 0 }, -1), { year: 2026, month: 11 });
  assert.deepEqual(shiftMonth({ year: 2026, month: 5 }, 0), { year: 2026, month: 5 });
});

test("grid starts on Monday and has only the weeks of the month", () => {
  // September 2026 (as in the design): starts on Tuesday, 5 rows.
  const sep = buildMonthGrid({ year: 2026, month: 8 });
  assert.equal(sep.length, 35);
  assert.deepEqual(getGridRange(sep), { from: "2026-08-31", to: "2026-10-04" });
  assert.equal(sep[0].isCurrentMonth, false);
  assert.equal(sep[1].key, "2026-09-01");

  // November 2026 starts on a Sunday: 6 rows.
  const nov = buildMonthGrid({ year: 2026, month: 10 });
  assert.equal(nov.length, 42);
  assert.deepEqual(getGridRange(nov), { from: "2026-10-26", to: "2026-12-06" });

  // February 2027 starts on a Monday and has 28 days: exactly 4 rows.
  const feb = buildMonthGrid({ year: 2027, month: 1 });
  assert.equal(feb.length, 28);
  assert.deepEqual(getGridRange(feb), { from: "2027-02-01", to: "2027-02-28" });
});

test("months of different length are built correctly", () => {
  const count = (year, month) =>
    buildMonthGrid({ year, month }).filter((cell) => cell.isCurrentMonth).length;
  assert.equal(count(2028, 1), 29);
  assert.equal(count(2027, 1), 28);
  assert.equal(count(2026, 11), 31);
});

test("deadline is placed on its day in Europe/Warsaw, not UTC", () => {
  // 23:30 UTC is already the next day in Poland (UTC+1 in winter, UTC+2 in summer).
  assert.equal(getDateKeyInZone("2026-11-29T23:30:00Z"), "2026-11-30");
  assert.equal(getDateKeyInZone("2026-07-15T22:30:00Z"), "2026-07-16");
  assert.equal(getDateKeyInZone("2026-11-29T10:00:00Z"), "2026-11-29");
});

test("groupByDateKey groups by day and sorts by deadline", () => {
  const groups = groupByDateKey([
    { id: 2, deadline: "2026-11-29T20:00:00Z" },
    { id: 1, deadline: "2026-11-29T08:00:00Z" },
    { id: 3, deadline: "2026-11-29T23:30:00Z" },
  ]);
  assert.deepEqual(groups["2026-11-29"].map((a) => a.id), [1, 2]);
  assert.deepEqual(groups["2026-11-30"].map((a) => a.id), [3]);
});

test("isKeyInMonth matches only the given month", () => {
  assert.equal(isKeyInMonth("2026-11-05", { year: 2026, month: 10 }), true);
  assert.equal(isKeyInMonth("2026-10-31", { year: 2026, month: 10 }), false);
  assert.equal(isKeyInMonth("2027-11-05", { year: 2026, month: 10 }), false);
});

test("assignment tone: done, today, overdue, upcoming", () => {
  const today = "2026-09-18";
  const at = (deadline, isSubmitted = false) => ({ deadline, isSubmitted });
  assert.equal(getAssignmentTone(at("2026-09-18T14:00:00Z"), today), "today");
  assert.equal(getAssignmentTone(at("2026-09-16T14:00:00Z"), today), "overdue");
  assert.equal(getAssignmentTone(at("2026-09-22T14:00:00Z"), today), "upcoming");
  assert.equal(getAssignmentTone(at("2026-09-14T14:00:00Z", true), today), "done");
  assert.equal(getAssignmentTone(at("2026-09-18T14:00:00Z", true), today), "done");
});

test("formatters match the design", () => {
  assert.equal(formatMonthTitle({ year: 2026, month: 8 }), "September 2026");
  assert.equal(formatDayTitle("2026-09-18"), "Friday, September 18, 2026");
  assert.equal(formatPanelDay("2026-09-18T14:00:00Z"), "Friday, Sep 18");
  assert.equal(formatDateRow("2026-09-18T14:00:00Z"), "Fri, Sep 18, 2026");
  // 14:00 UTC is 16:00 in Warsaw in September (UTC+2).
  assert.match(formatTime("2026-09-18T14:00:00Z"), /^4:00\sPM$/);
  assert.deepEqual(getWeekdayLabels().map((day) => day.short), [
    "Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun",
  ]);
});

test("formatDueLabel says Today for today's deadline and a short date otherwise", () => {
  const norm = (text) => text.replace(/\s/g, " ");
  const deadline = "2026-09-18T14:00:00Z"; // 16:00 in Warsaw (CEST)

  assert.equal(norm(formatDueLabel(deadline, "2026-09-18")), "Today, 4:00 PM");
  assert.equal(norm(formatDueLabel(deadline, "2026-09-17")), "Fri, Sep 18, 4:00 PM");
});

test("formatDueLabel drops the time for all-day events", () => {
  const midnightUtc = "2026-09-18T00:00:00Z";

  assert.equal(formatDueLabel(midnightUtc, "2026-09-18", { allDay: true }), "Today");
  assert.equal(formatDueLabel(midnightUtc, "2026-09-17", { allDay: true }), "Fri, Sep 18");
});

test("getDayStartIso gives Warsaw midnight in UTC, including DST changes", () => {
  assert.equal(getDayStartIso("2026-12-14"), "2026-12-13T23:00:00.000Z"); // winter, UTC+1
  assert.equal(getDayStartIso("2026-07-01"), "2026-06-30T22:00:00.000Z"); // summer, UTC+2
  assert.equal(getDayStartIso("2026-03-29"), "2026-03-28T23:00:00.000Z"); // spring-forward day starts at UTC+1
  assert.equal(getDayStartIso("2026-03-30"), "2026-03-29T22:00:00.000Z");
  assert.equal(getDayStartIso("2026-10-25"), "2026-10-24T22:00:00.000Z"); // fall-back day starts at UTC+2
  assert.equal(getDayStartIso("2026-10-25", 1), "2026-10-25T23:00:00.000Z");
  assert.equal(getDayStartIso("2026-12-31", 1), "2026-12-31T23:00:00.000Z"); // exclusive end across the year boundary
});
