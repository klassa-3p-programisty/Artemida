import { calendarMessages as t } from "../calendar.messages";
import { getWeekdayLabels } from "../calendarDates";
import styles from "../Calendar.module.css";
import CalendarDay from "./CalendarDay";

const WEEKDAYS = getWeekdayLabels();

export default function CalendarGrid({
  cells,
  todayKey,
  assignmentsByDay,
  selectedId,
  onSelectAssignment,
  onShowDay,
}) {
  return (
    <div>
      <ol className={styles.weekdays} aria-hidden="true">
        {WEEKDAYS.map((weekday) => (
          <li key={weekday.long}>
            <abbr title={weekday.long}>{weekday.short}</abbr>
          </li>
        ))}
      </ol>
      <ol className={styles.grid} aria-label={t.gridLabel}>
        {cells.map((cell) => (
          <CalendarDay
            key={cell.key}
            cell={cell}
            todayKey={todayKey}
            assignments={assignmentsByDay[cell.key] ?? []}
            selectedId={selectedId}
            onSelectAssignment={onSelectAssignment}
            onShowDay={onShowDay}
          />
        ))}
      </ol>
    </div>
  );
}
