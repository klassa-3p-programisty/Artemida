import { Link } from 'react-router'
import './task-details.css'

const deadline = new Intl.DateTimeFormat('en-GB', {
  dateStyle: 'long', timeStyle: 'short', timeZone: 'Europe/Warsaw'
})

export default function TaskDetails({ task, children, onDownload, downloading, downloadError }) {
  const subject = task.subjectName || 'Subject #' + task.subjectId
  return <main className="td">
    <div className="td-wrap">
      <Link to="/dashboard" className="td-back">← Dashboard</Link>
      <header>
        <span className="td-label">Task details &nbsp; / &nbsp; #{task.id}</span>
        <h1>{task.title}</h1>
        <p>{subject}</p>
      </header>
      <div className="td-grid">
        <section>
          <h2>Description</h2>
          <p className="td-description">{task.description?.trim() || 'No description provided.'}</p>
          <hr />
          <h2>Attachments <span className="td-count">{task.attachments.length}</span></h2>
          {!task.attachments.length && <p>No attachments available.</p>}
          {task.attachments.map(file => <button type="button" className="td-file" key={file.id}
            disabled={Boolean(downloading)} onClick={() => onDownload(file)}>
            <svg width="23" height="26" viewBox="0 0 24 26" fill="none" stroke="currentColor"
              strokeWidth="1.5" strokeLinejoin="round" aria-hidden="true">
              <path d="M4 2h10l6 6v16H4z M14 2v6h6 M8 13h8 M8 17h6"/>
            </svg>
            <span>{file.fileName}
              <small>{Number.isFinite(file.fileSize) ? Math.ceil(file.fileSize / 1024) + ' KB' : 'File'}</small>
            </span>
            <b>{downloading === file.id ? 'Saving…' : 'Download ↓'}</b>
          </button>)}
          {downloadError && <p role="alert">{downloadError}</p>}
        </section>
        <aside>
          <h2>Overview</h2>
          <dl>
            <dt>Status</dt>
            <dd><span className="td-pill">{task.status.replaceAll('_', ' ').toLowerCase()}</span></dd>
            <dt>Deadline</dt>
            <dd><time dateTime={task.deadline}>{deadline.format(new Date(task.deadline))}</time>
              <small>Warsaw time</small></dd>
          </dl>
          {children}
        </aside>
      </div>
    </div>
  </main>
}
