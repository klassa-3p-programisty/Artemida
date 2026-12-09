import { messages } from '../i18n'
import { DashboardTopBar } from '../features/dashboard/shared/components/DashboardTopBar'
import { DashboardSidebar } from '../features/dashboard/shared/components/DashboardSidebar'
import { StudentDashboardContainer } from '../features/dashboard/student/components/StudentDashboardContainer'
import { TeacherDashboardContainer } from '../features/dashboard/teacher/components/TeacherDashboardContainer'
import { AdminDashboardContainer } from '../features/dashboard/admin/components/AdminDashboardContainer'
import { UseSession as useSession } from '../features/auth/hooks/useAuth'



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
  const { data, isPending, isError } = useSession()

  const text = messages.dashboardSession

  // Extract session data from the backend response.
  const session = data?.data

  //Display the session loading state.
  if (isPending) {
    return <main role="status">{text.loading}</main>
  }

  // Handle session request errors.
  if (isError) {
    return <main role="alert">{text.error}</main>
  }

  // Prevent unauthenticated access.
  if (!session) {
    return <main>{text.signedOut}</main>
  }

  // Keep the dashboard hidden until the password is changed.
  if (session.mustChangePassword) {
    return <main>{text.passwordChangeRequired}</main>
  }

  // Extract the authenticated user's profile and role.
  const { user, role } = session

  //Prevent unsupported roles from accessing the dashboard.
  if (!['ADMIN', 'TEACHER', 'STUDENT'].includes(role)) {
    return <main>{text.unsupportedRole}</main>
  }

  // Render the dashboard layout.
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