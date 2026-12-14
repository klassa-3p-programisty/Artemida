import { useOutletContext } from "react-router";
import { StudentDashboardContainer } from "../features/dashboard/student/components/StudentDashboardContainer";
import { TeacherDashboardContainer } from "../features/dashboard/teacher/components/TeacherDashboardContainer";
import { AdminDashboardContainer } from "../features/dashboard/admin/components/AdminDashboardContainer";

// Render the dashboard corresponding to the authenticated user's role.
function RoleBasedDashboard({ role, user }) {
  switch (role) {
    case "ADMIN":
      return <AdminDashboardContainer />;

    case "TEACHER":
      return <TeacherDashboardContainer />;

    case "STUDENT":
      return <StudentDashboardContainer firstName={user.name} />;

    default:
      return null;
  }
}

// Render the role-specific dashboard using the validated session.
export default function DashboardPage() {
  const { role, user } = useOutletContext();

  return <RoleBasedDashboard role={role} user={user} />;
}
