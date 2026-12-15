import { calendarMessages as t } from "../calendar.messages";
import styles from "../Calendar.module.css";
import { ChevronLeftIcon, ChevronRightIcon } from "./Icons";

export default function CalendarHeader({
  title,
  isListOpen,
  onPrevious,
  onNext,
  onToday,
  onToggleList,
}) {
  return (
    <div className={styles.cardHeader}>
      <div className={styles.monthNav} role="group" aria-label={t.monthNavigationLabel}>
        <button type="button" className={styles.iconButton} onClick={onPrevious} aria-label={t.previousMonth}>
          <ChevronLeftIcon />
        </button>
        <button type="button" className={styles.iconButton} onClick={onNext} aria-label={t.nextMonth}>
          <ChevronRightIcon />
        </button>
        <h2 className={styles.monthTitle} aria-live="polite">
          {title}
        </h2>
      </div>
      <div className={styles.actions}>
        <button type="button" className={styles.button} onClick={onToday}>
          {t.today}
        </button>
        <button
          type="button"
          className={`${styles.button} ${isListOpen ? styles.buttonActive : styles.buttonSoft}`}
          aria-pressed={isListOpen}
          onClick={onToggleList}
        >
          {t.showAll}
        </button>
      </div>
    </div>
  );
}
