import { Routes, Route, Navigate } from "react-router";
import { PAGES } from "./pages";

import LoginPage from "../../pages/LoginPage";
import PasswordRecoveryPage from "../../pages/PasswordRecoveryPage";
import FirstLoginPage from "../../pages/FirstLoginPage";

import ProtectedRoute from "./ProtectedRoute";

export function MainRouter() {
  return (
    <Routes>
      <Route
        path="/"
        element={<Navigate to={PAGES.dashboard} replace />}
      />

      <Route path={PAGES.login} element={<LoginPage />} />

      <Route
        path={PAGES.passwordRecovery}
        element={<PasswordRecoveryPage />}
      />

      <Route element={<ProtectedRoute passwordChangeOnly />}>
        <Route
          path={PAGES.firstLogin}
          element={<FirstLoginPage />}
        />
      </Route>

      <Route element={<ProtectedRoute />}>
        <Route
          path={PAGES.dashboard}
          element={<div>Dashboard</div>}
        />
      </Route>

      <Route
        path="*"
        element={<Navigate to={PAGES.login} replace />}
      />
    </Routes>
  );
}