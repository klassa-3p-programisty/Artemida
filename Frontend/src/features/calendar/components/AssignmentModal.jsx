import { useEffect, useId, useRef, useState } from "react";
import { Link } from "react-router";

import { calendarMessages as t } from "../calendar.messages";
import { formatDueLabel, formatPanelDay, getAssignmentTone } from "../calendarDates";
import styles from "../Calendar.module.css";
import { ArrowRightIcon, ClockIcon, CloseIcon, DownloadIcon, UploadIcon } from "./Icons";
import { TONE_CLASS } from "./toneClass";

const ACCEPTED_TYPES = ["application/pdf", "image/jpeg", "image/png"];
const MAX_FILE_MB = 10; // assumption until the backend defines the limit
const MAX_FILE_BYTES = MAX_FILE_MB * 1024 * 1024;

function formatFileSize(bytes) {
  if (!Number.isFinite(bytes) || bytes <= 0) return "";
  if (bytes < 1024 * 1024) return `${Math.max(1, Math.round(bytes / 1024))} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

function getExtension(name = "") {
  const dot = name.lastIndexOf(".");
  return dot > 0 ? name.slice(dot + 1, dot + 5).toUpperCase() : "FILE";
}

function Fact({ label, value, isUrgent = false }) {
  return (
    <div className={styles.fact}>
      <dt>{label}</dt>
      <dd className={isUrgent ? styles.factUrgent : undefined}>{value}</dd>
    </div>
  );
}

function FileCard({ file }) {
  const extension = getExtension(file.name);
  const size = formatFileSize(file.sizeBytes);

  return (
    <li className={styles.file}>
      <span
        className={`${styles.fileBadge} ${extension === "PDF" ? "" : styles.fileBadgeOther}`}
        aria-hidden="true"
      >
        {extension}
      </span>
      <span className={styles.fileInfo}>
        <span className={styles.fileName}>{file.name}</span>
        {size && <span className={styles.fileSize}>{size}</span>}
      </span>
      {file.url && (
        <a
          className={styles.fileDownload}
          href={file.url}
          download={file.name}
          aria-label={t.modal.download(file.name)}
        >
          <DownloadIcon />
        </a>
      )}
    </li>
  );
}

// The zone is disabled until the page passes `onUploadWork(file)`:
// there is no submissions endpoint yet.
function UploadZone({ onUploadWork }) {
  const [error, setError] = useState("");
  const isDisabled = !onUploadWork;

  function handleChange(event) {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;

    if (!ACCEPTED_TYPES.includes(file.type)) {
      setError(t.modal.badType);
      return;
    }
    if (file.size > MAX_FILE_BYTES) {
      setError(t.modal.tooBig(MAX_FILE_MB));
      return;
    }

    setError("");
    onUploadWork(file);
  }

  return (
    <div>
      <label className={`${styles.upload} ${isDisabled ? styles.uploadDisabled : ""}`}>
        <input
          type="file"
          className={styles.visuallyHidden}
          accept=".pdf,.jpg,.jpeg,.png,application/pdf,image/jpeg,image/png"
          disabled={isDisabled}
          onChange={handleChange}
        />
        <span className={styles.uploadIcon}>
          <UploadIcon />
        </span>
        <span className={styles.uploadTitle}>{t.modal.uploadTitle}</span>
        <span className={styles.uploadHint}>{t.modal.uploadHint}</span>
      </label>
      {isDisabled && <p className={styles.uploadNote}>{t.modal.uploadUnavailable}</p>}
      {error && (
        <p className={styles.uploadError} role="alert">
          {error}
        </p>
      )}
    </div>
  );
}

// Details of one assignment in a native <dialog>: focus trap, Esc and an inert
// background come from the browser, no extra dependency.
export default function AssignmentModal({ assignment, todayKey, href, onClose, onUploadWork }) {
  const dialogRef = useRef(null);
  const titleId = useId();

  useEffect(() => {
    const dialog = dialogRef.current;
    if (dialog && !dialog.open) dialog.showModal();

    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";

    return () => {
      document.body.style.overflow = previousOverflow;
    };
  }, []);

  const requestClose = () => dialogRef.current?.close();

  function handleBackdropClick(event) {
    // Content is wrapped in .modalBody, so a click on the <dialog> itself is the backdrop.
    if (event.target === event.currentTarget) requestClose();
  }

  const tone = getAssignmentTone(assignment, todayKey);
  const isUrgent = tone === "today" || tone === "overdue";
  const attachments = assignment.attachments ?? [];
  const hasStatus = typeof assignment.isSubmitted === "boolean";
  const meta = [
    assignment.subjectName,
    assignment.teacherName,
    attachments.length > 0 ? t.modal.files(attachments.length) : "",
  ].filter(Boolean);

  const openContent = (
    <>
      {t.open}
      <ArrowRightIcon />
    </>
  );

  return (
    <dialog
      ref={dialogRef}
      className={styles.modal}
      aria-labelledby={titleId}
      onClose={onClose}
      onClick={handleBackdropClick}
    >
      <div className={styles.modalBody}>
        <div className={styles.modalTop}>
          <span className={`${styles.badge} ${styles.badgeWithIcon} ${TONE_CLASS[tone]}`}>
            {tone !== "done" && <ClockIcon />}
            {t.tone[tone]}
          </span>
          <button
            type="button"
            className={styles.iconButton}
            onClick={requestClose}
            aria-label={t.modal.closeLabel}
          >
            <CloseIcon />
          </button>
        </div>

        <header className={styles.modalHead}>
          <h2 id={titleId} className={styles.modalTitle}>
            {assignment.title}
          </h2>
          {meta.length > 0 && <p className={styles.modalMeta}>{meta.join(" · ")}</p>}
        </header>

        <dl className={`${styles.facts} ${styles.modalFacts}`}>
          {assignment.subjectName && <Fact label={t.facts.subject} value={assignment.subjectName} />}
          {assignment.teacherName && <Fact label={t.facts.teacher} value={assignment.teacherName} />}
          <Fact
            label={t.facts.due}
            value={formatDueLabel(assignment.deadline, todayKey, { allDay: assignment.allDay })}
            isUrgent={isUrgent}
          />
          {hasStatus && (
            <Fact
              label={t.facts.status}
              value={assignment.isSubmitted ? t.modal.submitted : t.modal.notSubmitted}
            />
          )}
        </dl>

        {assignment.description && <p className={styles.modalText}>{assignment.description}</p>}

        {attachments.length > 0 && (
          <ul className={styles.files}>
            {attachments.map((file) => (
              <FileCard key={file.id ?? file.name} file={file} />
            ))}
          </ul>
        )}

        {assignment.isSubmitted === false && <UploadZone onUploadWork={onUploadWork} />}

        <div className={styles.modalActions}>
          <button type="button" className={`${styles.button} ${styles.modalClose}`} onClick={requestClose}>
            {t.modal.close}
          </button>
          {href ? (
            <Link className={`${styles.openButton} ${styles.modalOpen}`} to={href}>
              {openContent}
            </Link>
          ) : (
            // The task page route is not known yet: the button stays disabled.
            <button type="button" className={`${styles.openButton} ${styles.modalOpen}`} disabled>
              {openContent}
            </button>
          )}
        </div>
      </div>
    </dialog>
  );
}
