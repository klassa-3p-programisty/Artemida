import { Outlet, useOutletContext } from 'react-router'
import { DashboardTopBar } from './DashboardTopBar'
import { DashboardSidebar } from './DashboardSidebar'
import '../styles/DashboardLayout.css'

// Provide a shared layout for authenticated dashboard pages.
export default function DashboardLayout() {
  const session = useOutletContext()
  const { user, role } = session

  return (
    <>
      <DashboardTopBar user={user} />

      <div className="dashboard-body">
        <DashboardSidebar role={role} user={user} />

        <Outlet context={session} />
      </div>
    </>
  )
}
