import classIcon from '../icons/class.svg'
import { DashboardDialog } from './DashboardDialog'
import { Link, useLocation } from 'react-router'
import overview from '../icons/overview.svg'
import calendar from '../icons/calendar.svg'
import chat from '../icons/chat.svg'
import tasks from '../icons/tasks.svg'
import bell from '../icons/notifications.svg'
import profile from '../icons/profile.svg'
import { PAGES } from '../../../../app/routes/pages'
import { messages } from '../../../../i18n'
import '../styles/DashboardSidebar.css'

// `target` is a heading ID on the dashboard page (an anchor); `to` is a page of
// its own. Each target matches an existing heading ID in the corresponding dashboard.
const sectionsByRole = {
  STUDENT: [
    { target: 'dashboard-stats-title', labelKey: 'stats' },
    { target: 'dashboard-notifications-title', labelKey: 'notifications' },
    { target: 'new-assignments-title', labelKey: 'newAssignments' },
    // The student menu calls this item "Calendar": it opens the calendar page.
    { to: PAGES.calendar, labelKey: 'upcomingDeadlines' },
    { target: 'unread-messages-title', labelKey: 'unreadMessages' },
  ],
  TEACHER: [
    { target: 'submissions-to-review-title', labelKey: 'submissionsToReview' },
    { target: 'unread-messages-title', labelKey: 'unreadMessages' },
    { target: 'dashboard-notifications-title', labelKey: 'notifications' },
    { to: PAGES.calendar, labelKey: 'calendar' },
  ],
  ADMIN: [
    { target: 'recovery-requests-title', labelKey: 'recoveryRequests' },
    { target: 'dashboard-notifications-title', labelKey: 'adminNotifications' },
    { to: PAGES.calendar, labelKey: 'calendar' },
  ],
}

// Use only existing destinations for each role.
const icons = {
  stats: overview,
  upcomingDeadlines: calendar,
  calendar,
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

  const { pathname, hash } = useLocation()
  if (!sections) return null

  const student = role === 'STUDENT'
  const menu = labels.studentMenu
  const className = user?.className?.trim()
  const classLabel = className ? menu.classLabel.replace('{name}', () => className) : menu.myClass
  const onDashboard = pathname === PAGES.dashboard
  const current = hash.slice(1) || sections[0].target

  return (
    <nav className="dashboard-sidebar" aria-label={labels.navigationLabel}>
      <p className="dashboard-workspace">{labels.workspace}</p>
      <ul>
        {sections.map(({ target, to, labelKey }) => {
          const content = (
            <>
              <img src={icons[labelKey]} width="24" height="24" alt="" />
              {student ? menu[labelKey] : labels[labelKey].title}
            </>
          )

          // A separate page, e.g. the calendar.
          if (to) {
            return (
              <li key={to}>
                <Link to={to} aria-current={pathname === to ? 'page' : undefined}>
                  {content}
                </Link>
              </li>
            )
          }

          // On another page the anchors lead back to the dashboard section.
          if (!onDashboard) {
            return (
              <li key={target}>
                <Link to={{ pathname: PAGES.dashboard, hash: `#${target}` }}>{content}</Link>
              </li>
            )
          }

          return (
            <li key={target}>
              <a href={`#${target}`} aria-current={current === target ? 'location' : undefined}>
                {content}
              </a>
            </li>
          )
        })}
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
