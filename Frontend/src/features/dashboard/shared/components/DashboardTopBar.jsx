import { useLogout } from '../../../auth/hooks/useAuth'
import logo from '../icons/logo.svg'
import { messages } from '../../../../i18n'
import '../styles/DashboardTopBar.css'

// Use the first letter of the given name and surname for the profile avatar.
export function DashboardTopBar({ user }) {
  const logout = useLogout()
  const labels = messages.dashboardSession
  const initials = `${user.name.charAt(0)}${user.surname.charAt(0)}`
  const fullName = `${user.name} ${user.surname}`

  return (
    <header className="dashboard-topbar">
      <div className="dashboard-brand">
        {/* The open book is decorative. The adjacent text names the app. */}
        <span className="dashboard-brand-mark" aria-hidden="true">
          <img src={logo} alt="" width="22" height="22" />
        </span>
        <span>{messages.dashboard.appName}</span>
      </div>

      {/* ProtectedRoute redirects after logout clears the session. */}
      <div style={{ marginInlineStart: 'auto' }}>
        <button type="button" onClick={() => logout.mutate()} disabled={logout.isPending}>
          {logout.isPending ? labels.loggingOut : labels.logout}
        </button>
        {logout.isError && <p role="alert">{labels.logoutError}</p>}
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
