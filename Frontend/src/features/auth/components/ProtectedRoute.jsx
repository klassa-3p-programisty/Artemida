import { Navigate, Outlet, useLocation } from "react-router";

import { useSession } from "../hooks/useAuth";
import { PAGES } from "../../../app/routes/pages";

export default function ProtectedRoute({ allowedRoles }) {
const {
data: session,
isPending,
isError,
error,
refetch,
isFetching,
} = useSession();

const location = useLocation();

if (isPending) {
return <p>Session checking...</p>;
}

if (isError) {
if (error.status === 401 && error.code !== "BASIC_AUTH_REQUIRED") {
return <Navigate to={PAGES.login} replace />;
}

if (error.status === 403) {
  return (
    <div>
      <p>Access denied. You don't have permission to access this page.</p>
    </div>
  );
}

return (
  <div>
    <p>
      {error.code === "BASIC_AUTH_REQUIRED"
        ? "Development server authentication failed."
        : "Unable to verify your session. Check your connection."}
    </p>

    <button onClick={() => refetch()} disabled={isFetching}>
      {isFetching ? "Checking..." : "Retry check"}
    </button>
  </div>
);
}

if (!session) {
return <Navigate to={PAGES.login} replace />;
}

const role = session.role ?? session.user?.role;
const mustChangePassword =
session.mustChangePassword ?? session.user?.mustChangePassword;

if (mustChangePassword && location.pathname !== PAGES.firstLogin) {
return <Navigate to={PAGES.firstLogin} replace />;
}

if (!mustChangePassword && location.pathname === PAGES.firstLogin) {
return <Navigate to={PAGES.dashboard} replace />;
}

const normalizedRole = role?.toUpperCase();

if (
  allowedRoles &&
  !allowedRoles.includes(normalizedRole)
) {
  return <p>You don't have access to this page.</p>;
}

return <Outlet />;
}