import { locale, messages } from '../../../../i18n'
import '../styles/UpcomingDeadlines.css'

const deadlineFormatter = new Intl.DateTimeFormat(locale, {
  day: 'numeric',
  month: 'long',
  hour: '2-digit',
  minute: '2-digit',
  timeZone: 'Europe/Warsaw',
})

export function UpcomingDeadlines({ status, assignments = [] }) {
  const labels = messages.dashboard.upcomingDeadlines
  let content

  if (status === 'loading') {
    content = <p role="status">{labels.loading}</p>
  } else if (status === 'error') {
    content = <p role="alert">{labels.error}</p>
  } else if (assignments.length === 0) {
    content = <p>{labels.empty}</p>
  } else {
    content = (
      <ul>
        {assignments.map((assignment) => (
          <li key={assignment.id}>
            <strong>{assignment.title}</strong>
            <p>{assignment.subjectName}</p>
            <time dateTime={assignment.deadline}>
              {deadlineFormatter.format(new Date(assignment.deadline))}
            </time>
          </li>
        ))}
      </ul>
    )
  }

  return (
    <section className="upcoming-deadlines" aria-labelledby="upcoming-deadlines-title">
      <h2 id="upcoming-deadlines-title">{labels.title}</h2>
      {content}
    </section>
  )
}