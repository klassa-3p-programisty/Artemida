import { messages } from '../../../../i18n'
import '../styles/DashboardSidebar.css'

// Each target matches an existing heading ID in the corresponding dashboard.
const sectionsByRole = {
  STUDENT: [
    { target: 'dashboard-stats-title', labelKey: 'stats' },
    { target: 'upcoming-deadlines-title', labelKey: 'upcomingDeadlines' },
    { target: 'unread-messages-title', labelKey: 'unreadMessages' },
    { target: 'new-assignments-title', labelKey: 'newAssignments' },
    { target: 'dashboard-notifications-title', labelKey: 'notifications' },
  ],
  TEACHER: [
    { target: 'submissions-to-review-title', labelKey: 'submissionsToReview' },
    { target: 'unread-messages-title', labelKey: 'unreadMessages' },
    { target: 'dashboard-notifications-title', labelKey: 'notifications' },
  ],
  ADMIN: [
    { target: 'recovery-requests-title', labelKey: 'recoveryRequests' },
    { target: 'dashboard-notifications-title', labelKey: 'adminNotifications' },
  ],
}

export function DashboardSidebar({ role }) {
  const labels = messages.dashboard
  const sections = sectionsByRole[role]

  if (!sections) return null

  return (
    <nav className="dashboard-sidebar" aria-label={labels.navigationLabel}>
      <ul>
        {sections.map(({ target, labelKey }) => (
          <li key={target}>
            <a href={`#${target}`}>{labels[labelKey].title}</a>
          </li>
        ))}
      </ul>
    </nav>
  )
}