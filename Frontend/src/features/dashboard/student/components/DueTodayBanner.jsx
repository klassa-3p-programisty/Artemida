import { locale, messages } from '../../../../i18n'

const timeZone = 'Europe/Warsaw'

// Compare calendar dates in the school's time zone.
const dayFormatter = new Intl.DateTimeFormat('pl-PL', {
  timeZone,
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
})

// Display the time using the interface language.
const timeFormatter = new Intl.DateTimeFormat(locale, {
  timeZone,
  hour: '2-digit',
  minute: '2-digit',
})

export function DueTodayBanner({ status, assignments = [], now = new Date() }) {
  // The deadlines card already handles its own loading and error messages.
  if (status !== 'ready') return null

  const today = dayFormatter.format(now)
  let nearestAssignment = null
  let nearestTime = Infinity

  // Find the earliest remaining deadline today without reordering the list.
  for (const assignment of assignments) {
    const deadline = Date.parse(assignment.deadline)

    if (
      Number.isFinite(deadline) &&
      deadline >= now.getTime() &&
      deadline < nearestTime &&
      dayFormatter.format(deadline) === today
    ) {
      nearestAssignment = assignment
      nearestTime = deadline
    }
  }

  if (!nearestAssignment) return null

  return (
    <aside className="due-today-banner" aria-labelledby="due-today-title">
      <div>
        <h2 id="due-today-title">{messages.dashboard.dueToday}</h2>
        <p>{nearestAssignment.title} · {nearestAssignment.subjectName}</p>
      </div>

      <time dateTime={nearestAssignment.deadline}>
        {timeFormatter.format(nearestTime)}
      </time>
    </aside>
  )
}