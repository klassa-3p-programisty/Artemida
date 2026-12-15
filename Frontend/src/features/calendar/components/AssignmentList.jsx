import { calendarMessages as t } from "../calendar.messages";
import { formatDeadline, getAssignmentTone } from "../calendarDates";
import styles from "../Calendar.module.css";
import { TONE_CLASS } from "./toneClass";

export default function AssignmentList({ assignments, todayKey, onSelect }) {
  return (
    <ul className={styles.assignmentList}>
      {assignments.map((assignment) => {
        const tone = getAssignmentTone(assignment, todayKey);
        const meta = [assignment.subjectName, formatDeadline(assignment.deadline)]
          .filter(Boolean)
          .join(" · ");

        return (
          <li key={assignment.id}>
            <button type="button" className={styles.assignmentRow} onClick={() => onSelect(assignment)}>
              <span className={styles.rowHead}>
                <span className={styles.rowTitle}>{assignment.title}</span>
                <span className={`${styles.pill} ${TONE_CLASS[tone]}`}>{t.tone[tone]}</span>
              </span>
              <span className={styles.rowMeta}>{meta}</span>
            </button>
          </li>
        );
      })}
    </ul>
  );
}
