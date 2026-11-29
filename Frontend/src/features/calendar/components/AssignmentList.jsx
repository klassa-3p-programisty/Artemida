import { Link } from "react-router";

import { calendarMessages as t } from "../calendar.messages";
import { formatDeadline, formatTime } from "../calendarDates";
import styles from "../Calendar.module.css";

// getAssignmentHref(assignment) -> path of the task page, or a falsy value.
// The link is rendered only when the app provides a route for it.
export default function AssignmentList({ assignments, getAssignmentHref, showDate = false }) {
  return (
    <ul className={styles.assignmentList}>
      {assignments.map((assignment) => {
        const href = getAssignmentHref?.(assignment);

        return (
          <li key={assignment.id} className={styles.assignment}>
            <div className={styles.assignmentHead}>
              <strong className={styles.assignmentTitle}>{assignment.title}</strong>
              <time dateTime={assignment.deadline} className={styles.assignmentTime}>
                {showDate ? formatDeadline(assignment.deadline) : formatTime(assignment.deadline)}
              </time>
            </div>
            {assignment.subjectName && (
              <p className={styles.assignmentSubject}>{assignment.subjectName}</p>
            )}
            {assignment.description && (
              <p className={styles.assignmentDescription}>{assignment.description}</p>
            )}
            {href && (
              <Link className={styles.assignmentLink} to={href}>
                {t.open}
              </Link>
            )}
          </li>
        );
      })}
    </ul>
  );
}
