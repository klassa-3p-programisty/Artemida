import reading from '../../shared/icons/reading.svg'
import writing from '../../shared/icons/writing.svg'
import science from '../../shared/icons/science.svg'

// Default to the book when the API supplies no activity type.
const icons = { reading, writing, science }
import { locale, messages } from '../../../../i18n'
import '../styles/UpcomingDeadlines.css'

const day = new Intl.DateTimeFormat('pl-PL', { timeZone: 'Europe/Warsaw' })
const deadlineFormatter = new Intl.DateTimeFormat(locale, {
  day: 'numeric',
  month: 'long',
  hour: '2-digit',
  minute: '2-digit',
  timeZone: 'Europe/Warsaw',
})

export function UpcomingDeadlines({ status, assignments = [] }) {
  const labels = messages.dashboard.upcomingDeadlines
  const today = day.format(new Date())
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
            <span className="deadline-tile" data-kind={assignment.iconKind}>
              <img src={Object.hasOwn(icons, assignment.iconKind) ? icons[assignment.iconKind] : reading}
                width="24" height="24" alt="" />
            </span>
            <strong>{assignment.title}</strong>
            <p>{assignment.subjectName}{assignment.teacherName && ` · ${assignment.teacherName}`}</p>
            <time dateTime={assignment.deadline} data-today={day.format(new Date(assignment.deadline)) === today}>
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
