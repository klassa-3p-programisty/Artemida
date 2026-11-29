// Run with: node --test src/features/calendar/calendarDates.test.js
import test from "node:test";
import assert from "node:assert/strict";

import {
  buildMonthGrid,
  getDateKeyInZone,
  getGridRange,
  groupByDateKey,
  isKeyInMonth,
  shiftMonth,
} from "./calendarDates.js";

test("shiftMonth crosses year boundaries in both directions", () => {
  assert.deepEqual(shiftMonth({ year: 2026, month: 11 }, 1), { year: 2027, month: 0 });
  assert.deepEqual(shiftMonth({ year: 2027, month: 0 }, -1), { year: 2026, month: 11 });
  assert.deepEqual(shiftMonth({ year: 2026, month: 5 }, 0), { year: 2026, month: 5 });
});

test("grid has 42 cells and starts on a Monday", () => {
  // November 2026 starts on a Sunday, so the grid starts on Monday 26 October.
  const grid = buildMonthGrid({ year: 2026, month: 10 });
  assert.equal(grid.length, 42);
  assert.equal(grid[0].key, "2026-10-26");
  assert.equal(grid[0].isCurrentMonth, false);
  assert.equal(grid[6].key, "2026-11-01");
  assert.equal(grid[6].isCurrentMonth, true);
  assert.deepEqual(getGridRange(grid), { from: "2026-10-26", to: "2026-12-06" });
});

test("months of different length are built correctly", () => {
  const leap = buildMonthGrid({ year: 2028, month: 1 }).filter((c) => c.isCurrentMonth);
  const common = buildMonthGrid({ year: 2027, month: 1 }).filter((c) => c.isCurrentMonth);
  const long = buildMonthGrid({ year: 2026, month: 11 }).filter((c) => c.isCurrentMonth);
  assert.equal(leap.length, 29);
  assert.equal(common.length, 28);
  assert.equal(long.length, 31);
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
