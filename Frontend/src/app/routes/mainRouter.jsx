import { Routes, Route, Navigate } from "react-router";

import { PAGES } from "./pages";
import LoginPage from "../../pages/LoginPage";
import DashboardPage from "../../pages/DashboardPage";
import FirstLoginPage from "../../pages/FirstLoginPage";
import ProtectedRoute from "../../features/auth/components/ProtectedRoute";

export function MainRouter() {
  return (
    <Routes>
      <Route
        path="/"
        element={<Navigate to={PAGES.login} replace />}
      />

      <Route
        path={PAGES.login}
        element={<LoginPage />}
      />

      <Route element={<ProtectedRoute />}>
        <Route
          path={PAGES.dashboard}
          element={<DashboardPage />}
        />

        <Route
          path={PAGES.firstLogin}
          element={<FirstLoginPage />}
        />
      </Route>
    </Routes>
  );
}