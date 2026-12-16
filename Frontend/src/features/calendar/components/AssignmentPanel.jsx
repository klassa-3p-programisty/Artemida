import { calendarMessages as t } from "../calendar.messages";
import {
  formatDateRow,
  formatPanelDay,
  formatTime,
  getAssignmentTone,
} from "../calendarDates";
import styles from "../Calendar.module.css";
import AssignmentList from "./AssignmentList";
import { ArrowRightIcon } from "./Icons";
import { TONE_CLASS } from "./toneClass";

function Fact({ label, value, isUrgent = false }) {
  return (
    <div className={styles.fact}>
      <dt>{label}</dt>
      <dd className={isUrgent ? styles.factUrgent : undefined}>{value}</dd>
    </div>
  );
}

// Right-hand card: details of the selected assignment, or (when `list` is
// given) a list of assignments to pick from. "Open assignment" opens the modal.
export default function AssignmentPanel({
  assignment,
  todayKey,
  list,
  listTitle,
  onSelect,
  onOpen,
}) {
  if (list) {
    return (
      <aside className={styles.panel} aria-live="polite">
        <h2 className={styles.panelListTitle}>{listTitle}</h2>
        {list.length > 0 ? (
          <AssignmentList assignments={list} todayKey={todayKey} onSelect={onSelect} />
        ) : (
          <p className={styles.panelText}>{t.listEmpty}</p>
        )}
      </aside>
    );
  }

  if (!assignment) {
    return (
      <aside className={styles.panel} aria-live="polite">
        <p className={styles.panelText}>{t.panelEmpty}</p>
      </aside>
    );
  }

  const tone = getAssignmentTone(assignment, todayKey);
  const isUrgent = tone === "today" || tone === "overdue";

  return (
    <aside className={styles.panel} aria-live="polite">
      <div className={styles.panelTop}>
        <span className={`${styles.badge} ${TONE_CLASS[tone]}`}>{t.tone[tone]}</span>
        <time dateTime={assignment.deadline} className={styles.panelDay}>
          {formatPanelDay(assignment.deadline)}
        </time>
      </div>
      <h2 className={styles.panelTitle}>{assignment.title}</h2>
      <dl className={styles.facts}>
        <Fact label={t.facts.date} value={formatDateRow(assignment.deadline)} />
        <Fact
          label={t.facts.deadline}
          value={assignment.allDay ? t.allDay : formatTime(assignment.deadline)}
          isUrgent={isUrgent}
        />
        {assignment.teacherName && <Fact label={t.facts.teacher} value={assignment.teacherName} />}
        {assignment.subjectName && <Fact label={t.facts.subject} value={assignment.subjectName} />}
      </dl>
      {assignment.description && <p className={styles.panelText}>{assignment.description}</p>}
      <button type="button" className={styles.openButton} onClick={() => onOpen(assignment)}>
        {t.open}
        <ArrowRightIcon />
      </button>
    </aside>
  );
}
