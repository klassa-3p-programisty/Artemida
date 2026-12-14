import { Outlet } from 'react-router'
import { useSession } from '../../features/auth/hooks/useAuth'
import { messages } from '../../i18n'

const allowedRoles = ['STUDENT', 'TEACHER', 'ADMIN']

// ProtectedRoute handles login and password changes. Share its cached session.
export default function DashboardRoute() {
  const { data: session } = useSession()
  const role = (session?.role ?? session?.user?.role)?.toUpperCase()

  if (!session?.user || !allowedRoles.includes(role)) {
    return <main role="alert">{messages.dashboardSession.unsupportedRole}</main>
  }

  return <Outlet context={{ ...session, role }} />
}
