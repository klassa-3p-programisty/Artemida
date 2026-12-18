import { NavLink } from 'react-router'
import { useNotifications } from '../hooks/useNotifications'
import './Navigation.css'

export default function Navigation() {
  const { unreadCount } = useNotifications()
  return <nav className="art-nav" aria-label="Main">
    <strong>ARTEMIDA</strong>
    <NavLink to="/dashboard">Dashboard</NavLink>
    <NavLink to="/notifications">Notifications {unreadCount > 0 &&
      <b data-testid="navigation-unread-count" aria-live="polite">{unreadCount}</b>}
    </NavLink>
  </nav>
}
