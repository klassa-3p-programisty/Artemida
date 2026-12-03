import { locale, messages } from '../../../../i18n'
import { StatCard } from './StatCard'
import { NewAssignments } from './NewAssignments'
import { UpcomingDeadlines } from './UpcomingDeadlines'
import { UnreadMessages } from '../../shared/components/UnreadMessages'
import { DashboardNotifications } from '../../shared/components/DashboardNotifications'
import { DueTodayBanner } from './DueTodayBanner'
import '../styles/DashboardStats.css'
import '../../shared/styles/DashboardLayout.css'


// Display the school date using the current interface language.
const dashboardDateFormatter = new Intl.DateTimeFormat(locale, {
  weekday: 'long',
  day: 'numeric',
  month: 'long',
  year: 'numeric',
  timeZone: 'Europe/Warsaw',
})



// Each section receives its own status so one failed request can be shown locally.
export function StudentDashboard({
  firstName,
  stats,
  newAssignments,
  deadlines,
  unreadMessages,
  notifications,
}) {
  const labels = messages.dashboard

    // Fall back to the panel title when the profile has no first name.
    const name = firstName?.trim()
    const greeting = name
    ? labels.studentGreeting.replace('{name}', () => name)
    : labels.studentTitle
    const today = new Date()


  return (
    <main className="student-dashboard">
        {/* Keep the greeting and date together above the summary cards. */}
        <header className="student-dashboard-heading">
        <h1>{greeting}</h1>
        <time dateTime={today.toISOString()}>
            {dashboardDateFormatter.format(today)}
        </time>
        </header>


      {/* Totals can include more items than the previews below. */}
      <section className="dashboard-stats" aria-labelledby="dashboard-stats-title">
        <h2 id="dashboard-stats-title">{labels.stats.title}</h2>

        <dl className="dashboard-stats-grid">
            {/* Use separate totals so each card can show the full count. */}
            <StatCard
                kind="newAssignments"
                label={labels.stats.newAssignments}
                value={stats?.newAssignments ?? '-'}
                caption={labels.statCaptions.newAssignments}
            />
            <StatCard
                kind="unreadMessages"
                label={labels.stats.unreadMessages}
                value={stats?.unreadMessages ?? '-'}
                caption={labels.statCaptions.unreadMessages}
            />
            <StatCard
                kind="dueThisWeek"
                label={labels.stats.dueThisWeek}
                value={stats?.dueThisWeek ?? '-'}
                caption={labels.statCaptions.dueThisWeek}
            />
        </dl>
      </section>

        {/* Preview the banner one hour before the sample deadline. */}
        <DueTodayBanner
        status={deadlines.status}
        assignments={deadlines.items}
        />

        {/* Pair upcoming deadlines with messages, as in the student dashboard design. */}
        <div className="dashboard-sections">
        <UpcomingDeadlines
            status={deadlines.status}
            assignments={deadlines.items}
        />
        <UnreadMessages
            status={unreadMessages.status}
            items={unreadMessages.items}
        />
        <NewAssignments
            status={newAssignments.status}
            assignments={newAssignments.items}
        />
        <DashboardNotifications
            status={notifications.status}
            notifications={notifications.items}
        />
        </div>
    </main>
  )
}