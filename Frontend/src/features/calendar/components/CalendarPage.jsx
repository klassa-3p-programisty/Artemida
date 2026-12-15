import { useMemo, useState } from "react";
import { calendarMessages as t } from "../calendar.messages";
import {
  buildMonthGrid,
  formatDayTitle,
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
import AssignmentModal from "./AssignmentModal";
import AssignmentPanel from "./AssignmentPanel";
import CalendarGrid from "./CalendarGrid";
import CalendarHeader from "./CalendarHeader";
import { CalendarIcon } from "./Icons";

const MONTH_SCOPE = "month";

// Both props are optional:
//   getAssignmentHref(assignment) - task page route, once it exists;
//   onUploadWork(file)           - submit handler, once the submissions API exists.
export default function CalendarPage({ getAssignmentHref, onUploadWork }) {
  const [todayKey] = useState(getTodayKey);
  const [month, setMonth] = useState(() => getMonthFromKey(todayKey));
  // Assignment picked by the user; until then the card shows today's first one.
  const [picked, setPicked] = useState(null);
  // null = details card, "month" = all homeworks of the month, "YYYY-MM-DD" = one day.
  const [listScope, setListScope] = useState(null);
  // Assignment shown in the details modal.
  const [opened, setOpened] = useState(null);

  const cells = useMemo(() => buildMonthGrid(month), [month]);
  const { from, to } = getGridRange(cells);
  const { data, isPending, isError, error, isPlaceholderData, refetch } =
    useCalendarAssignments({ from, to });

  const assignmentsByDay = useMemo(() => groupByDateKey(data ?? []), [data]);
  const monthAssignments = useMemo(
    () =>
      sortByDeadline(data ?? []).filter((assignment) =>
        isKeyInMonth(getDateKeyInZone(assignment.deadline), month),
      ),
    [data, month],
  );

  const selected = picked ?? assignmentsByDay[todayKey]?.[0] ?? null;

  let list = null;
  let listTitle = "";
  if (listScope === MONTH_SCOPE) {
    list = monthAssignments;
    listTitle = t.allInMonth(formatMonthTitle(month));
  } else if (listScope) {
    list = assignmentsByDay[listScope] ?? [];
    listTitle = formatDayTitle(listScope);
  }

  function showMonth(nextMonth) {
    setMonth(nextMonth);
    setListScope((scope) => (scope === MONTH_SCOPE ? scope : null));
  }

  function selectAssignment(assignment) {
    setPicked(assignment);
    setListScope(null);
  }

  function goToToday() {
    setMonth(getMonthFromKey(getTodayKey()));
    setPicked(null);
    setListScope(null);
  }

  let body;

  if (isError) {
    body = (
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
    body = (
      <p className={styles.status} role="status">
        {t.loading}
      </p>
    );
  } else {
    body = (
      <CalendarGrid
        cells={cells}
        todayKey={todayKey}
        assignmentsByDay={assignmentsByDay}
        selectedId={selected?.id}
        onSelectAssignment={selectAssignment}
        onShowDay={setListScope}
      />
    );
  }

  return (
    <main className={styles.page}>
      <header className={styles.pageHeader}>
        <div>
          <h1 className={styles.title}>{t.title}</h1>
          <p className={styles.subtitle}>{t.subtitle}</p>
        </div>
        <p className={styles.todayDate}>
          <CalendarIcon />
          <time dateTime={todayKey}>{formatDayTitle(todayKey)}</time>
        </p>
      </header>

      <div className={styles.layout}>
        <section className={styles.card} aria-busy={isPlaceholderData}>
          <CalendarHeader
            title={formatMonthTitle(month)}
            isListOpen={listScope === MONTH_SCOPE}
            onPrevious={() => showMonth(shiftMonth(month, -1))}
            onNext={() => showMonth(shiftMonth(month, 1))}
            onToday={goToToday}
            onToggleList={() => setListScope((scope) => (scope === MONTH_SCOPE ? null : MONTH_SCOPE))}
          />
          {body}
        </section>

        <AssignmentPanel
          assignment={selected}
          todayKey={todayKey}
          list={list}
          listTitle={listTitle}
          onSelect={selectAssignment}
          onOpen={setOpened}
        />
      </div>

      {opened && (
        <AssignmentModal
          assignment={opened}
          todayKey={todayKey}
          href={getAssignmentHref?.(opened)}
          onUploadWork={onUploadWork}
          onClose={() => setOpened(null)}
        />
      )}
    </main>
  );
}
