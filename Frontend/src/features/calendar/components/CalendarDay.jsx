import { calendarMessages as t, formatTaskCount } from "../calendar.messages";
import { formatDayTitle } from "../calendarDates";
import styles from "../Calendar.module.css";

const MAX_VISIBLE_TITLES = 2;

export default function CalendarDay({ cell, isToday, assignments, onSelect }) {
  const count = assignments.length;
  const className = [
    styles.day,
    !cell.isCurrentMonth && styles.dayOutside,
    isToday && styles.dayToday,
  ]
    .filter(Boolean)
    .join(" ");

  const dayNumber = (
    <time dateTime={cell.key} className={styles.dayNumber}>
      {cell.day}
    </time>
  );

  // Days without assignments are not interactive, so they are not tab stops.
  if (count === 0) {
    return (
      <li className={className} aria-current={isToday ? "date" : undefined}>
        {dayNumber}
      </li>
    );
  }

  const hidden = count - MAX_VISIBLE_TITLES;

  return (
    <li className={className} aria-current={isToday ? "date" : undefined}>
      <button
        type="button"
        className={styles.dayButton}
        onClick={() => onSelect(cell.key)}
        aria-label={`${formatDayTitle(cell.key)}, ${formatTaskCount(count)}`}
      >
        {dayNumber}
        <span className={styles.count} aria-hidden="true">
          {count}
        </span>
        <span className={styles.chips} aria-hidden="true">
          {assignments.slice(0, MAX_VISIBLE_TITLES).map((assignment) => (
            <span key={assignment.id} className={styles.chip}>
              {assignment.title}
            </span>
          ))}
          {hidden > 0 && (
            <span className={styles.chipMore}>
              +{hidden} {t.more}
            </span>
          )}
        </span>
      </button>
    </li>
  );
}
