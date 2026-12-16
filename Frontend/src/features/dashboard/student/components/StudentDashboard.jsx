import { useSearchParams } from 'react-router'
import { CalendarPage } from '../../../calendar'
import dateIcon from '../../shared/icons/date.svg'
import { locale, messages } from '../../../../i18n'
import { StatCard } from './StatCard'
import { NewAssignments } from './NewAssignments'
import { UpcomingDeadlines } from './UpcomingDeadlines'
import { UnreadMessages } from '../../shared/components/UnreadMessages'
import { DashboardNotifications } from '../../shared/components/DashboardNotifications'
import { DueTodayBanner } from './DueTodayBanner'
import { countDueThisWeek } from '../countDueThisWeek'
import '../styles/DashboardStats.css'


// Display the school date using the current interface language.
const dashboardDateFormatter = new Intl.DateTimeFormat(locale === 'en-GB' ? 'en-US' : locale, {
  weekday: 'long',
  day: 'numeric',
  month: 'long',
  year: 'numeric',
  timeZone: 'Europe/Warsaw',
})



// Each section receives its own status so one failed request can be shown locally.
export function StudentDashboard({
  firstName,
  missingClass,
  retry,
  newAssignments,
  deadlines,
  unreadMessages,
  notifications,
}) {
  const [params] = useSearchParams()
  const view = params.get('view')
  const labels = messages.dashboard

  // Use the panel title for an incomplete profile.
  const name = firstName?.trim()
  const greeting = name ? labels.studentGreeting.replace('{name}', () => name) : labels.studentTitle
  const today = new Date()

  // Count only loaded previews. Missing data must stay distinct from an empty list.
  const stats = {
    newAssignments: newAssignments.status === 'ready' ? newAssignments.items.length : '-',
    unreadMessages: unreadMessages.status === 'ready'
      ? unreadMessages.items.length
      : labels.unreadMessages[unreadMessages.status],
    dueThisWeek: deadlines.status === 'ready' ? countDueThisWeek(deadlines.items, today) : '-',
  }


  // The newest and upcoming lists can overlap. Keep each available task once.
  const tasks = new Map([...newAssignments.items, ...deadlines.items].map(task => [task.id, task]))

  // A selected view starts at the top of the main panel, without a fragment jump.
  if (view === 'upcomingDeadlines' && deadlines.status === 'ready') {
    return <CalendarPage dashboardTasks={Array.from(tasks.values())} />
  }

  const panels = {
    newAssignments: <NewAssignments status={newAssignments.status} assignments={Array.from(tasks.values())} />,
    notifications: (
      <DashboardNotifications
        status={notifications.status}
        notifications={notifications.items}
        retry={notifications.retry}
      />
    ),
    unreadMessages: <UnreadMessages status={unreadMessages.status} items={unreadMessages.items} />,
    upcomingDeadlines: <UpcomingDeadlines status={deadlines.status} assignments={deadlines.items} now={today} />,
  }
  // Explain missing class data separately from a network or session failure.
  const notice = retry ? (
    <div className="dashboard-notice" role="alert">
      {labels.loadError}
      <button type="button" onClick={() => retry()}>{labels.retry}</button>
    </div>
  ) : missingClass ? (
    <p className="dashboard-notice">{labels.noClass}</p>
  ) : null

  if (Object.hasOwn(panels, view)) {
    return <main className="student-dashboard">
      {notice}
      {(!missingClass || view === 'notifications' || view === 'unreadMessages') && panels[view]}
    </main>
  }

  return (
    <main className="student-dashboard">
      <header className="student-dashboard-heading">
        <div>
          <h1>{greeting}</h1>
          <p>{labels.subtitle}</p>
        </div>
        <time dateTime={today.toISOString()}>
          <img src={dateIcon} alt="" width="22" height="22" />
          {dashboardDateFormatter.format(today)}
        </time>
      </header>


      {notice}
      <section className="dashboard-stats" aria-labelledby="dashboard-stats-title">
        <h2 id="dashboard-stats-title">{labels.stats.title}</h2>

        <dl className="dashboard-stats-grid">
            <StatCard
                kind="newAssignments"
                label={labels.stats.newAssignments}
                value={stats.newAssignments}
                caption={labels.statCaptions.newAssignments}
            />
            <StatCard
                kind="unreadMessages"
                label={labels.stats.unreadMessages}
                value={stats.unreadMessages}
                caption={unreadMessages.status === 'ready' ? labels.statCaptions.unreadMessages : null}
            />
            <StatCard
                kind="dueThisWeek"
                label={labels.stats.dueThisWeek}
                value={stats.dueThisWeek}
                caption={labels.statCaptions.dueThisWeek}
            />
        </dl>
      </section>

      <DueTodayBanner status={deadlines.status} assignments={deadlines.items} now={today} />

      <div className="dashboard-sections">
        {missingClass ? panels.notifications : panels.upcomingDeadlines}
        {panels.unreadMessages}
        {!missingClass && notifications.retry && panels.notifications}
      </div>
    </main>
  )
}
