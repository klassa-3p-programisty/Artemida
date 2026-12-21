import TaskDetailsPage from "../../features/task-details/TaskDetailsPage"
import { Routes, Route, Navigate } from "react-router";

import { PAGES } from "./pages";

import LoginPage from "../../pages/LoginPage";
import DashboardPage from "../../pages/DashboardPage";
import FirstLoginPage from "../../pages/FirstLoginPage";
import PasswordRecoveryPage from "../../pages/PasswordRecoveryPage";

import ProtectedRoute from "../../features/auth/components/ProtectedRoute";
import DashboardRoute from "./DashboardRoute";
import DashboardLayout from "../../features/dashboard/shared/components/DashboardLayout";
import { CalendarPage } from "../../features/calendar";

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

      <Route element={<ProtectedRoute />}>
        <Route path="/tasks/:taskId" element={<TaskDetailsPage />} />
        <Route element={<DashboardRoute />}>
          <Route element={<DashboardLayout />}>
            <Route path={PAGES.dashboard} element={<DashboardPage />} />
          </Route>
        </Route>

        <Route
          path={PAGES.calendar}
          element={<CalendarPage />}
        />

        <Route
          path={PAGES.firstLogin}
          element={<FirstLoginPage />}
        />
      </Route>

      <Route
        path="*"
        element={<Navigate to={PAGES.login} replace />}
      />
    </Routes>
  );
}
