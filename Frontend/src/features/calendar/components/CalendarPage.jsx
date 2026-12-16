import { useMemo, useState } from "react";

import { calendarMessages as t } from "../calendar.messages";
import {
  buildMonthGrid,
  formatMonthTitle,
  getDateKeyInZone,
  getGridRange,
  getMonthFromKey,
  getTodayKey,
  groupByDateKey,
  isKeyInMonth,
  shiftMonth,
  sortByDeadline,
} from "../calendarDates";
import { useCalendarAssignments } from "../hooks/useCalendarAssignments";
import styles from "../Calendar.module.css";
import AssignmentList from "./AssignmentList";
import CalendarGrid from "./CalendarGrid";
import CalendarHeader from "./CalendarHeader";
import DayAssignmentsDialog from "./DayAssignmentsDialog";

// getAssignmentHref(assignment) is optional: pass it once the task page route exists.
export default function CalendarPage({ getAssignmentHref, dashboardTasks }) {
  const [todayKey] = useState(getTodayKey);
  const [month, setMonth] = useState(() => getMonthFromKey(todayKey));
  const [selectedKey, setSelectedKey] = useState(null);

  const cells = useMemo(() => buildMonthGrid(month), [month]);
  const { from, to } = getGridRange(cells);
  // The dashboard already has the available assignments for this student.
  const query = useCalendarAssignments({ from, to, enabled: !dashboardTasks });
  const { isPlaceholderData, error, refetch } = query;
  const isPending = !dashboardTasks && query.isPending;
  const isError = !dashboardTasks && query.isError;
  const data = dashboardTasks ?? query.data;

  const assignmentsByDay = useMemo(() => groupByDateKey(data ?? []), [data]);
  const monthAssignments = useMemo(
    () =>
      sortByDeadline(data ?? []).filter((assignment) =>
        isKeyInMonth(getDateKeyInZone(assignment.deadline), month),
      ),
    [data, month],
  );

  function showMonth(nextMonth) {
    setMonth(nextMonth);
    setSelectedKey(null);
  }

  let content;

  if (isError) {
    content = (
      <div className={styles.status} role="alert">
        <p>{error?.status === 403 ? t.forbidden : t.error}</p>
        {error?.status !== 403 && (
          <button type="button" className={styles.button} onClick={() => refetch()}>
            {t.retry}
          </button>
        )}
      </div>
    );
  } else if (isPending) {
    content = (
      <p className={styles.status} role="status">
        {t.loading}
      </p>
    );
  } else {
    content = (
      <>
        <CalendarGrid
          cells={cells}
          todayKey={todayKey}
          assignmentsByDay={assignmentsByDay}
          onSelectDay={setSelectedKey}
        />
        <section className={styles.monthList} aria-labelledby="calendar-month-list-title">
          <h2 id="calendar-month-list-title" className={styles.sectionTitle}>
            {t.monthListTitle}
          </h2>
          {monthAssignments.length > 0 ? (
            <AssignmentList
              assignments={monthAssignments}
              getAssignmentHref={getAssignmentHref}
              showDate
            />
          ) : (
            <p>{t.monthEmpty}</p>
          )}
        </section>
      </>
    );
  }

  return (
    <main className={styles.page} aria-busy={isPlaceholderData}>
      <h1 className={styles.title}>{t.title}</h1>
      {dashboardTasks && <p>{t.dashboardPreview}</p>}
      <CalendarHeader
        title={formatMonthTitle(month)}
        onPrevious={() => showMonth(shiftMonth(month, -1))}
        onNext={() => showMonth(shiftMonth(month, 1))}
        onToday={() => showMonth(getMonthFromKey(getTodayKey()))}
      />
      {content}
      <DayAssignmentsDialog
        dateKey={selectedKey}
        assignments={selectedKey ? (assignmentsByDay[selectedKey] ?? []) : []}
        onClose={() => setSelectedKey(null)}
        getAssignmentHref={getAssignmentHref}
      />
    </main>
  );
}
