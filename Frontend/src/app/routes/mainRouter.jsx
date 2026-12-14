import { Routes, Route, Navigate } from "react-router";
import { PAGES } from "./pages";
import LoginPage from "../../pages/LoginPage";
import FirstLoginPage from "../../pages/FirstLoginPage";
import AdminRecoveryPage from "../../pages/admin/AdminRecoveryPage";
import ProtectedRoute from "./ProtectedRoute";

export function MainRouter() {
  return (
    <Routes>
      <Route path="/" element={<Navigate to={PAGES.login} replace />} />

      <Route path={PAGES.login} element={<LoginPage />} />

      <Route element={<ProtectedRoute />}>
        <Route path={PAGES.dashboard} element={<div>Dashboard</div>} />
      </Route>

      <Route element={<ProtectedRoute passwordChangeOnly />}>
        <Route path={PAGES.firstLogin} element={<FirstLoginPage />} />
      </Route>

      <Route element={<ProtectedRoute requiredRole="ADMIN" />}>
        <Route path={PAGES.adminRecovery} element={<AdminRecoveryPage />} />
      </Route>
    </Routes>
  );
}
