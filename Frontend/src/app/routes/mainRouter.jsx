import { Routes, Route, Navigate } from "react-router";
import { PAGES } from "./pages";
import ProtectedRoute from "../../features/auth/components/ProtectedRoute";
import LoginPage from "../../pages/LoginPage";

export function MainRouter() {
  return (
    <Routes>
      <Route path="/" element={<Navigate to={PAGES.dashboard} replace />} />
      <Route path={PAGES.login} element={<LoginPage />} />

      <Route element={<ProtectedRoute />}>
        <Route
          path={PAGES.firstLogin}
          element={<div>First Login (FE-002)</div>}
        />
        <Route
          path={PAGES.dashboard}
          element={<div>Dashboard (FE-006)</div>}
        />
      </Route>

      <Route path="*" element={<Navigate to={PAGES.login} replace />} />
    </Routes>
  );
}