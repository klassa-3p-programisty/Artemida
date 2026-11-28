import { Navigate, Outlet, useLocation } from "react-router";

import { useSession } from "../hooks/useAuth";
import { PAGES } from "../../../app/routes/pages";

export default function ProtectedRoute({ allowedRoles }) {
  const {
    data: session,
    isPending,
    isError,
    refetch,
  } = useSession();

  const location = useLocation();

  if (isPending) {
    return <p>Проверка сессии...</p>;
  }

  if (isError) {
    return (
      <div>
       <p>Failed to verify session. Check your connection to the server.</p>
        <button onClick={() => refetch()}>
          Retry check
        </button>
      </div>
    );
  }

  if (!session) {
    return <Navigate to={PAGES.login} replace />;
  }

  const role = session.role ?? session.user?.role;

  if (
    session.mustChangePassword &&
    location.pathname !== PAGES.firstLogin
  ) {
    return <Navigate to={PAGES.firstLogin} replace />;
  }

  if (
    !session.mustChangePassword &&
    location.pathname === PAGES.firstLogin
  ) {
    return <Navigate to={PAGES.dashboard} replace />;
  }

  if (allowedRoles && !allowedRoles.includes(role)) {
    return <p>You don't have access to this page.</p>;
  }

  return <Outlet />;
}