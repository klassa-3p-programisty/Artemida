import '@fontsource/inter/latin-400.css'
import '@fontsource/inter/latin-ext-400.css'
import { useStudentDashboard } from '../../student/useStudentDashboard'
import { Outlet, useOutletContext } from 'react-router'
import { DashboardTopBar } from './DashboardTopBar'
import { DashboardSidebar } from './DashboardSidebar'
import '../styles/DashboardLayout.css'

// Provide a shared layout for authenticated dashboard pages.
export default function DashboardLayout() {
  const session = useOutletContext()
  const { user, role } = session

  const lists = useStudentDashboard(user.id, role === 'STUDENT')

  return (
    <>
      <DashboardTopBar user={user} />

      <div className="dashboard-body">
        <DashboardSidebar role={role} user={user} lists={lists} />

        <Outlet context={{ ...session, lists }} />
      </div>
    </>
  )
}
