import { Routes, Route, Navigate } from "react-router";
import { PAGES } from "./pages";
import LoginPage from "../../pages/LoginPage";
import DashboardPage from "../../pages/DashboardPage";
import DashboardRoute from "./DashboardRoute";

export function MainRouter() {
  return (
    <Routes>
      <Route path="/" element={<Navigate to={PAGES.login} replace />} />
      <Route path={PAGES.login} element={<LoginPage />} />
      <Route element={<DashboardRoute />}>
        <Route path={PAGES.dashboard} element={<DashboardPage />} />
      </Route>
    </Routes>
  );
}