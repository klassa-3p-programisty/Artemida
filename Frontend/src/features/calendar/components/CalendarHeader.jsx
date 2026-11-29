import { calendarMessages as t } from "../calendar.messages";
import styles from "../Calendar.module.css";

export default function CalendarHeader({ title, onPrevious, onNext, onToday }) {
  return (
    <div className={styles.header}>
      <h2 className={styles.monthTitle} aria-live="polite">
        {title}
      </h2>
      <div className={styles.controls} role="group" aria-label={t.monthNavigationLabel}>
        <button type="button" className={styles.button} onClick={onPrevious} aria-label={t.previousMonth}>
          ‹
        </button>
        <button type="button" className={styles.button} onClick={onToday}>
          {t.today}
        </button>
        <button type="button" className={styles.button} onClick={onNext} aria-label={t.nextMonth}>
          ›
        </button>
      </div>
    </div>
  );
}
