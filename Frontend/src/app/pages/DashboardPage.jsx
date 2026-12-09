import { messages } from '../../i18n'
import { DashboardTopBar } from '../../features/dashboard/shared/components/DashboardTopBar'
import { DashboardSidebar } from '../../features/dashboard/shared/components/DashboardSidebar'
import { StudentDashboardContainer } from '../../features/dashboard/student/components/StudentDashboardContainer'
import { TeacherDashboardContainer } from '../../features/dashboard/teacher/components/TeacherDashboardContainer'
import { AdminDashboardContainer } from '../../features/dashboard/admin/components/AdminDashboardContainer'
import { useEffect, useState } from 'react'
import { getCurrentSession } from '../../features/auth/api/getCurrentSession'




// Render sample cards for the role returned by the backend.
function RoleBasedDashboard({ role, user }) {
  switch (role) {
    // Load recovery requests and recent events for the signed-in admin.
    case 'ADMIN':
      return <AdminDashboardContainer />

    // Load the dashboard for the authenticated teacher.
    case 'TEACHER':
      return <TeacherDashboardContainer />
    // Load the dashboard using the authenticated student's first name.
    case 'STUDENT':
      return <StudentDashboardContainer firstName={user.name} />

    default:
      return null
  }
}

// Restore the session before displaying the dashboard or its navigation.
export default function DashboardPage() {
  const [status, setStatus] = useState('loading')
  const [session, setSession] = useState(null)
  const text = messages.dashboardSession

  useEffect(() => {
    const controller = new AbortController()

    // Ignore a request if this component has already left the page.
    async function restoreSession() {
      try {
        const currentSession = await getCurrentSession({
          signal: controller.signal,
        })

        if (controller.signal.aborted) return

        setSession(currentSession)
        setStatus(currentSession ? 'ready' : 'signedOut')
      } catch {
        if (!controller.signal.aborted) {
          setStatus('error')
        }
      }
    }

    restoreSession()
    return () => controller.abort()
  }, [])

  // Explain the current state before rendering any dashboard content.
  if (status === 'loading') return <main role="status">{text.loading}</main>
  if (status === 'signedOut') return <main>{text.signedOut}</main>
  if (status === 'error') return <main role="alert">{text.error}</main>

  // Keep the dashboard hidden while a password change is required.
  if (session.mustChangePassword) {
    return <main>{text.passwordChangeRequired}</main>
  }

  // Only display navigation for roles that have a dashboard.
  const { role, user } = session
  if (!['STUDENT', 'TEACHER', 'ADMIN'].includes(role)) {
    return <main>{text.unsupportedRole}</main>
  }

  return (
    <>
      <DashboardTopBar user={user} />

      <div className="dashboard-body">
        <DashboardSidebar role={role} />
        <RoleBasedDashboard role={role} user={user} />
      </div>
    </>
  )
}