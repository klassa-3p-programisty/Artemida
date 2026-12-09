import { Routes, Route, Navigate } from "react-router";
import { PAGES } from "./pages";
import LoginPage from "../../pages/LoginPage";
import FirstLoginPage from "../../pages/FirstLoginPage";
import ProtectedRoute from "./ProtectedRoute";

export function MainRouter() {
  return (
    <Routes>
      <Route
        path="/"
        element={<Navigate to={PAGES.login} replace />}
      />

      <Route path={PAGES.login} element={<LoginPage />} />

      {/* Password change required */}
      <Route element={<ProtectedRoute passwordChangeOnly={true} />}>
        <Route
          path={PAGES.firstLogin}
          element={<FirstLoginPage />}
        />
      </Route>

      {/* Fully authorized users */}
      <Route element={<ProtectedRoute />}>
        <Route
          path={PAGES.dashboard}
          element={<div>Dashboard</div>}
        />
      </Route>
    </Routes>
  );
}