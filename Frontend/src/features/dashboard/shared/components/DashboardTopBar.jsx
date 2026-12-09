import { messages } from '../../../../i18n'
import '../styles/DashboardTopBar.css'

// Use the first letter of the given name and surname for the profile avatar.
export function DashboardTopBar({ user }) {
  const initials = `${user.name.charAt(0)}${user.surname.charAt(0)}`
  const fullName = `${user.name} ${user.surname}`

  return (
    <header className="dashboard-topbar">
      <div className="dashboard-brand">
        {/* The open book is decorative. The adjacent text names the app. */}
        <span className="dashboard-brand-mark" aria-hidden="true">
          <svg
            width="18"
            height="18"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.7"
            strokeLinejoin="round"
          >
            <path d="M12 6C9 4 6 4 3 5v14c3-1 6-1 9 1 3-2 6-2 9-1V5c-3-1-6-1-9 1Z" />
            <path d="M12 6v14" />
          </svg>
        </span>
        <span>{messages.dashboard.appName}</span>
      </div>

      {/* Show initials visually and expose the full name to screen readers. */}
      <span
        className="dashboard-avatar"
        role="img"
        aria-label={fullName}
        title={fullName}
      >
        {initials}
      </span>
    </header>
  )
}