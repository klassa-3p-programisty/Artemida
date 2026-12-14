import { Navigate, Outlet, useLocation } from "react-router";

import { useSession } from "../hooks/useAuth";
import { PAGES } from "../../../app/routes/pages";

function isPasswordChangeRequired(error) {
  if (error?.status !== 403) {
    return false;
  }

  return (
    error.code === "PASSWORD_CHANGE_REQUIRED" ||
    error.code === "MUST_CHANGE_PASSWORD" ||
    error.message?.trim().toLowerCase() ===
      "password change required"
  );
}

export default function ProtectedRoute({ allowedRoles }) {
  const location = useLocation();

  const {
    data: session,
    isPending,
    isError,
    error,
    refetch,
    isFetching,
  } = useSession();

  const isFirstLoginRoute =
    location.pathname === PAGES.firstLogin;

  if (isPending) {
    return (
      <div role="status">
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

    if (error?.code === "BASIC_AUTH_REQUIRED") {
      return (
        <div role="alert">
          <p>Development server authentication failed.</p>

          <button
            onClick={() => refetch()}
            disabled={isFetching}
          >
            {isFetching ? "Checking..." : "Retry check"}
          </button>
        </div>
      );
    }

    if (error?.status === 401) {
      return (
        <Navigate
          to={PAGES.login}
          state={{ from: location }}
          replace
        />
      );
    }

    if (error?.status === 403) {
      return (
        <div role="alert">
          <h2>Access denied</h2>

          <p>
            You do not have permission to access this page.
          </p>
        </div>
      );
    }

    return (
      <div role="alert">
        <p>
          Unable to verify your session. Check your connection.
        </p>

        <button
          onClick={() => refetch()}
          disabled={isFetching}
        >
          {isFetching ? "Checking..." : "Retry check"}
        </button>
      </div>
    );
  }

  if (!session) {
    return (
      <Navigate
        to={PAGES.login}
        state={{ from: location }}
        replace
      />
    );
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

  const role = session.role ?? session.user?.role;
  const normalizedRole = role?.toUpperCase();

  if (
    allowedRoles &&
    !allowedRoles.includes(normalizedRole)
  ) {
    return (
      <div role="alert">
        <h2>Access denied</h2>
        <p>You don't have access to this page.</p>
      </div>
    );
  }

  return <Outlet />;
}