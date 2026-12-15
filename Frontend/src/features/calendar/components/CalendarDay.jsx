import { calendarMessages as t } from "../calendar.messages";
import { formatTime, getAssignmentTone } from "../calendarDates";
import styles from "../Calendar.module.css";
import { TONE_CLASS } from "./toneClass";

const MAX_CHIPS = 2;

export default function CalendarDay({
  cell,
  todayKey,
  assignments,
  selectedId,
  onSelectAssignment,
  onShowDay,
}) {
  const isToday = cell.key === todayKey;
  const className = [
    styles.day,
    !cell.isCurrentMonth && styles.dayOutside,
    isToday && styles.dayToday,
  ]
    .filter(Boolean)
    .join(" ");

  // With more than MAX_CHIPS assignments the last slot becomes "+N more".
  const visible =
    assignments.length > MAX_CHIPS ? assignments.slice(0, MAX_CHIPS - 1) : assignments;
  const hidden = assignments.length - visible.length;

  return (
    <li className={className} aria-current={isToday ? "date" : undefined}>
      <time dateTime={cell.key} className={styles.dayNumber}>
        {cell.day}
      </time>
      {assignments.length > 0 && (
        <div className={styles.chips}>
          {visible.map((assignment) => {
            const isSelected = assignment.id === selectedId;
            const chipClass = [
              styles.chip,
              TONE_CLASS[getAssignmentTone(assignment, todayKey)],
              isSelected && styles.chipSelected,
            ]
              .filter(Boolean)
              .join(" ");

            return (
              <button
                key={assignment.id}
                type="button"
                className={chipClass}
                aria-pressed={isSelected}
                aria-label={`${assignment.title}, ${formatTime(assignment.deadline)}`}
                onClick={() => onSelectAssignment(assignment)}
              >
                {assignment.title}
              </button>
            );
          })}
          {hidden > 0 && (
            <button type="button" className={styles.chipMore} onClick={() => onShowDay(cell.key)}>
              +{hidden} {t.more}
            </button>
          )}
        </div>
      )}
    </li>
  );
}
