import { Link } from 'react-router'
import { locale, messages } from '../../../../i18n'
import due from '../../shared/icons/due.svg'
import overdue from '../../shared/icons/overdue.svg'
import writing from '../../shared/icons/writing.svg'
import science from '../../shared/icons/science.svg'
import '../styles/UpcomingDeadlines.css'

// Match the English dashboard's month-first dates and twelve-hour clock.
const timeZone = 'Europe/Warsaw'
const language = locale === 'en-GB' ? 'en-US' : locale
const day = new Intl.DateTimeFormat(language, { timeZone })
const shortDate = new Intl.DateTimeFormat(language, {
  weekday: 'short', month: 'short', day: 'numeric', timeZone,
})
const clock = new Intl.DateTimeFormat(language, { hour: 'numeric', minute: '2-digit', timeZone })
const relative = new Intl.RelativeTimeFormat(locale)

// Use the actual deadline to distinguish today's tasks from late and upcoming work.
function DeadlineRow({ assignment, now, index }) {
  const labels = messages.dashboard.upcomingDeadlines
  const deadline = new Date(assignment.deadline)
  const remaining = deadline - now
  if (!Number.isFinite(remaining)) return null

  const today = day.format(deadline) === day.format(now)
  const state = remaining < 0 ? 'overdue' : today ? 'due' : 'todo'
  const icon = { overdue, due, todo: index % 2 ? writing : science }[state]
  const time = clock.format(deadline)
  const minutes = Math.ceil(remaining / 60000)
  const relativeTime = Math.abs(minutes) >= 1440
    ? relative.format(Math.round(minutes / 1440), 'day')
    : Math.abs(minutes) >= 60
      ? relative.format(Math.round(minutes / 60), 'hour')
      : relative.format(minutes, 'minute')

  return (
    <li data-state={state}>
      <span className="deadline-tile">
        <img src={icon} width="24" height="24" alt="" />
      </span>
      <div>
        <strong>{assignment.title}</strong>
        <p>{[assignment.subjectName, assignment.teacherName].filter(Boolean).join(' · ')}</p>
      </div>
      <time dateTime={assignment.deadline}>
        {today ? `${labels.today}, ${time}` : shortDate.format(deadline)}
        <small>{state === 'todo' ? time : relativeTime}</small>
      </time>
      <span className="deadline-status">{labels[state]}</span>
    </li>
  )
}

// Limit the overview to four rows and keep the full dashboard lists accessible.
export function UpcomingDeadlines({ status, assignments = [], now = new Date() }) {
  const labels = messages.dashboard.upcomingDeadlines
  return (
    <section className="upcoming-deadlines" aria-labelledby="upcoming-deadlines-title">
      <header>
        <h2 id="upcoming-deadlines-title">{labels.title}</h2>
        <Link to="?view=newAssignments">{labels.showAll}</Link>
      </header>
      {status === 'loading' && <p role="status">{labels.loading}</p>}
      {status === 'error' && <p role="alert">{labels.error}</p>}
      {status === 'ready' && !assignments.length && <p>{labels.empty}</p>}
      <ul>
        {assignments.slice(0, 4).map((assignment, index) => (
          <DeadlineRow key={assignment.id} assignment={assignment} now={now} index={index} />
        ))}
      </ul>
    </section>
  )
}
