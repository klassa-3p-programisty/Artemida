import classIcon from '../icons/class.svg'
import { DashboardDialog } from './DashboardDialog'
import { useLocation } from 'react-router'
import overview from '../icons/overview.svg'
import calendar from '../icons/calendar.svg'
import chat from '../icons/chat.svg'
import tasks from '../icons/tasks.svg'
import bell from '../icons/notifications.svg'
import profile from '../icons/profile.svg'
import { messages } from '../../../../i18n'
import '../styles/DashboardSidebar.css'

// Each target matches an existing heading ID in the corresponding dashboard.
const sectionsByRole = {
  STUDENT: [
    { target: 'dashboard-stats-title', labelKey: 'stats' },
    { target: 'dashboard-notifications-title', labelKey: 'notifications' },
    { target: 'new-assignments-title', labelKey: 'newAssignments' },
    { target: 'upcoming-deadlines-title', labelKey: 'upcomingDeadlines' },
    { target: 'unread-messages-title', labelKey: 'unreadMessages' },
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

// Use only existing destinations for each role.
const icons = {
  stats: overview,
  upcomingDeadlines: calendar,
  unreadMessages: chat,
  newAssignments: tasks,
  submissionsToReview: tasks,
  recoveryRequests: profile,
  notifications: bell,
  adminNotifications: bell,
}

export function DashboardSidebar({ role, user }) {
  const labels = messages.dashboard
  const sections = sectionsByRole[role]

  const { hash } = useLocation()
  if (!sections) return null

  const student = role === 'STUDENT'
  const menu = labels.studentMenu
  const className = user?.className?.trim()
  const classLabel = className ? menu.classLabel.replace('{name}', () => className) : menu.myClass
  const current = hash.slice(1) || sections[0].target

  return (
    <nav className="dashboard-sidebar" aria-label={labels.navigationLabel}>
      <p className="dashboard-workspace">{labels.workspace}</p>
      <ul>
        {sections.map(({ target, labelKey }) => (
          <li key={target}>
            <a href={`#${target}`} aria-current={current === target ? 'location' : undefined}>
              <img src={icons[labelKey]} width="24" height="24" alt="" />
              {student ? menu[labelKey] : labels[labelKey].title}
            </a>
          </li>
        ))}
        {student && (
          <li>
            <DashboardDialog
              title={menu.profile}
              trigger={<><img src={profile} width="24" height="24" alt="" />{menu.profile}</>}
            >
              <p>{user?.name} {user?.surname}</p>
              <p>{labels.roles[role]}</p>
              {className && <p>{classLabel}</p>}
            </DashboardDialog>
          </li>
        )}
      </ul>

      {/* A missing class must not be replaced with a sample class number. */}
      {student && (
        <div className="sidebar-class">
          <p className="dashboard-workspace">{menu.myClass}</p>
          <DashboardDialog
            title={menu.myClass}
            trigger={<>{classLabel}<img src={classIcon} width="15" height="15" alt="" /></>}
          >
            <p>{className ? classLabel : menu.missingClass}</p>
          </DashboardDialog>
        </div>
      )}
      {user && (
        <div className="dashboard-profile">
          <span className="dashboard-avatar" aria-hidden="true">
            {user.name?.charAt(0)}{user.surname?.charAt(0)}
          </span>
          <div>
            <p>{user.name} {user.surname}</p>
            <p>{labels.roles[role]}{student && className && ' · ' + classLabel}</p>
          </div>
        </div>
      )}
    </nav>
  )
}
