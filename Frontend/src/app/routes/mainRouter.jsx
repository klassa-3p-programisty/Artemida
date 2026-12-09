import { Routes, Route, Navigate } from "react-router";
import { PAGES } from "./pages";
import LoginPage from "../../pages/LoginPage";
import DashboardPage from "../../pages/DashboardPage";
import DashboardRoute from "./DashboardRoute";
import DashboardLayout from "../../features/dashboard/shared/components/DashboardLayout";

export function MainRouter() {
  return (
    <Routes>
      <Route path={PAGES.login} element={<LoginPage />} />

      <Route element={<DashboardRoute />}>
        <Route element={<DashboardLayout />}>

          <Route path={PAGES.dashboard} element={<DashboardPage />} />

        </Route>
      </Route>
    </Routes>
  );
}