import { Navigate, Outlet, useLocation } from "react-router";
import { useSession } from "../hooks/useAuth";
import { PAGES } from "../../../app/routes/pages";

function isPasswordChangeRequired(error) {
  if (!error || error.status !== 403) return false;
  const text = `${error.code ?? ""} ${error.message ?? ""}`.toLowerCase();
  return (
    text.includes("password") ||
    text.includes("first") ||
    text.includes("must change")
  );
}

export default function ProtectedRoute() {
  const location = useLocation();
  const { data: session, isPending, isError, error } = useSession();

  const isFirstLoginRoute = location.pathname === PAGES.firstLogin;

  if (isPending) {
    return (
      <div role="status" style={{ padding: "2rem", textAlign: "center" }}>
        Loading session...
      </div>
    );
  }

  if (isError) {
    if (isPasswordChangeRequired(error)) {
      return isFirstLoginRoute ? (
        <Outlet />
      ) : (
        <Navigate to={PAGES.firstLogin} replace />
      );
    }

    if (error?.status === 403) {
      return (
        <div role="alert" style={{ padding: "2rem", textAlign: "center" }}>
          <h2>Access denied</h2>
          <p>{error.message || "You do not have permission to access this page."}</p>
        </div>
      );
    }

    return <Navigate to={PAGES.login} state={{ from: location }} replace />;
  }

  if (!session) {
    return <Navigate to={PAGES.login} state={{ from: location }} replace />;
  }

  if (session.mustChangePassword) {
    return isFirstLoginRoute ? (
      <Outlet />
    ) : (
      <Navigate to={PAGES.firstLogin} replace />
    );
  }

  if (isFirstLoginRoute) {
    return <Navigate to={PAGES.dashboard} replace />;
  }

  return <Outlet />;
}