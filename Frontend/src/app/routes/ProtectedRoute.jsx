
import { Navigate, Outlet } from "react-router";
import { UseSession } from "../../features/auth/hooks/useAuth";
import { PAGES } from "./pages";

function ProtectedRoute({ passwordChangeOnly = false }) {
  const { data, isLoading, isError } = UseSession();

  if (isLoading) {
    return <p>Loading...</p>;
  }

  if (isError || !data) {
    return <Navigate to={PAGES.login} replace />;
  }

  if (passwordChangeOnly) {
    if (!data.mustChangePassword) {
      return <Navigate to={PAGES.dashboard} replace />;
    }

    return <Outlet />;
  }

  if (data.mustChangePassword) {
    return <Navigate to={PAGES.firstLogin} replace />;
  }

  return <Outlet />;
}

export default ProtectedRoute;
