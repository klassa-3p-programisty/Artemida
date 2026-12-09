import { useOutletContext } from "react-router";
import { DashboardTopBar } from "../features/dashboard/shared/components/DashboardTopBar";
import { DashboardSidebar } from "../features/dashboard/shared/components/DashboardSidebar";
import { StudentDashboardContainer } from "../features/dashboard/student/components/StudentDashboardContainer";
import { TeacherDashboardContainer } from "../features/dashboard/teacher/components/TeacherDashboardContainer";
import { AdminDashboardContainer } from "../features/dashboard/admin/components/AdminDashboardContainer";

// Render the dashboard corresponding to the authenticated user's role.
function RoleBasedDashboard({ role, user }) {
  switch (role) {
    case 'ADMIN':
      return <AdminDashboardContainer user={user} />;
    case 'TEACHER':
      return <TeacherDashboardContainer user={user} />;
    case 'STUDENT':
      return <StudentDashboardContainer firstname={user.name} />;

      default:
      return null;
  }
};

// Render the dashboard using the validated session.
export default function DashboardPage() {
  const { role, user } = useOutletContext();

  return (
    <>
      <DashboardTopBar user={user} />
      <div className="dashboard-body">
        <DashboardSidebar role={role} />
        <RoleBasedDashboard role={role} user={user} />
      </div>
    </>
  )
};