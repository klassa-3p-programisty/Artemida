import arrow from '../../shared/icons/arrow.svg'
import { DashboardDialog } from '../../shared/components/DashboardDialog'
import reminder from '../../shared/icons/reminder.svg'
import { locale, messages } from '../../../../i18n'

const timeZone = 'Europe/Warsaw'

// Compare calendar dates in the school's time zone.
const dayFormatter = new Intl.DateTimeFormat(locale === 'en-GB' ? 'en-US' : locale, {
  timeZone,
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
})

// Display the time using the interface language.
const timeFormatter = new Intl.DateTimeFormat(locale === 'en-GB' ? 'en-US' : locale, {
  timeZone,
  hour: 'numeric',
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

  const labels = messages.dashboard
  const due = (
    <time dateTime={nearestAssignment.deadline}>
      {labels.dueBy} {timeFormatter.format(nearestTime)}
    </time>
  )

  return (
    <aside className="due-today-banner" aria-labelledby="due-today-title">
      <span className="dashboard-reminder-icon">
        <img src={reminder} alt="" width="26" height="26" />
      </span>
      <div>
        <h2 id="due-today-title">
          {labels.todayHeading}
          <span>{labels.dueToday}</span>
        </h2>
        <p>{nearestAssignment.title} · {nearestAssignment.subjectName} · {due}</p>
      </div>
      <DashboardDialog
        title={nearestAssignment.title}
        trigger={<>{labels.openAssignment}<img src={arrow} width="20" height="20" alt="" /></>}
      >
        <p>{nearestAssignment.subjectName}</p>
        <p>{due}</p>
        {nearestAssignment.description && <p>{nearestAssignment.description}</p>}
      </DashboardDialog>
    </aside>
  )
}
