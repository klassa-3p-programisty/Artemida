import { useLogout } from '../../../auth/hooks/useAuth'
import logoutIcon from '../icons/logout.svg'
import classIcon from '../icons/class.svg'
import { DashboardDialog } from './DashboardDialog'
import { Link, useSearchParams } from 'react-router'
import overview from '../icons/overview.svg'
import calendar from '../icons/calendar.svg'
import chat from '../icons/chat.svg'
import tasks from '../icons/tasks.svg'
import bell from '../icons/notifications.svg'
import profile from '../icons/profile.svg'
import { messages } from '../../../../i18n'
import '../styles/DashboardSidebar.css'

// Select dashboard views without triggering native anchor scrolling.
const sectionsByRole = {
  STUDENT: [
    'stats',
    'notifications',
    'newAssignments',
    'upcomingDeadlines',
    'unreadMessages',
  ],
  TEACHER: [
    'stats',
    'submissionsToReview',
    'unreadMessages',
    'notifications',
  ],
  ADMIN: [
    'stats',
    'recoveryRequests',
    'adminNotifications',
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

export function DashboardSidebar({ role, user, lists }) {
  const logout = useLogout()
  const session = messages.dashboardSession
  const labels = messages.dashboard
  const sections = sectionsByRole[role]

  const [params] = useSearchParams()
  if (!sections) return null

  const student = role === 'STUDENT'
  const menu = labels.studentMenu
  const className = user?.className?.trim()
  const classLabel = className ? menu.classLabel.replace('{name}', () => className) : menu.myClass
  const view = params.get('view')
  const current = sections.includes(view) ? view : 'stats'

  return (
    <nav className="dashboard-sidebar" aria-label={labels.navigationLabel}>
      <p className="dashboard-workspace">{labels.workspace}</p>
      <ul>
        {sections.map((labelKey) => (
          <li key={labelKey}>
            <Link to={labelKey === 'stats' ? '?' : `?view=${labelKey}`} aria-current={current === labelKey ? 'location' : undefined}>
              <img src={icons[labelKey]} width="24" height="24" alt="" />
              {student || labelKey === 'stats' ? menu[labelKey] : labels[labelKey].title}
              {student && lists[labelKey]?.status === 'ready' && lists[labelKey].items.length > 0 && (
                <span className="sidebar-count">{lists[labelKey].items.length}</span>
              )}
            </Link>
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
          <button type="button" className="sidebar-logout" disabled={logout.isPending}
            aria-label={logout.isPending ? session.loggingOut : session.logout}
            title={session.logout} onClick={() => logout.mutate()}>
            <img src={logoutIcon} alt="" width="22" height="22" />
          </button>
        </div>
      )}
      {logout.isError && <p role="alert">{session.logoutError}</p>}
    </nav>
  )
}
