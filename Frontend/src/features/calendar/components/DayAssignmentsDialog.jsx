import { useEffect, useRef } from "react";

import { calendarMessages as t } from "../calendar.messages";
import { formatDayTitle } from "../calendarDates";
import styles from "../Calendar.module.css";
import AssignmentList from "./AssignmentList";

const TITLE_ID = "calendar-day-dialog-title";

// Native <dialog>: focus trapping, Esc to close and the backdrop come from the browser.
export default function DayAssignmentsDialog({ dateKey, assignments, onClose, getAssignmentHref }) {
  const dialogRef = useRef(null);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;

    if (dateKey && !dialog.open) {
      dialog.showModal();
    } else if (!dateKey && dialog.open) {
      dialog.close();
    }
  }, [dateKey]);

  // The dialog has no padding, so a click on the backdrop targets the dialog itself.
  function handleClick(event) {
    if (event.target === event.currentTarget) onClose();
  }

  return (
    <dialog
      ref={dialogRef}
      className={styles.dialog}
      aria-labelledby={TITLE_ID}
      onClose={onClose}
      onClick={handleClick}
    >
      {dateKey && (
        <div className={styles.dialogBody}>
          <div className={styles.dialogHeader}>
            <h3 id={TITLE_ID} className={styles.dialogTitle}>
              {formatDayTitle(dateKey)}
            </h3>
            <button type="button" className={styles.button} onClick={onClose}>
              {t.close}
            </button>
          </div>
          {assignments.length > 0 ? (
            <AssignmentList assignments={assignments} getAssignmentHref={getAssignmentHref} />
          ) : (
            <p>{t.dayEmpty}</p>
          )}
        </div>
      )}
    </dialog>
  );
}
