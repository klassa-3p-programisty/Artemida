
import { Routes, Route, Navigate, Outlet } from "react-router";

import { PAGES } from "./pages";

import LoginPage from "../../pages/LoginPage";
import DashboardPage from "../../pages/DashboardPage";
import FirstLoginPage from "../../pages/FirstLoginPage";
import PasswordRecoveryPage from "../../pages/PasswordRecoveryPage";
import NotificationsPage from "../../pages/NotificationsPage";

import ProtectedRoute from "../../features/auth/components/ProtectedRoute";

import Navigation from "../../features/notifications/components/Navigation";
import NotificationsProvider from "../../features/notifications/context/NotificationsProvider";

export function MainRouter() {
    return (
        <Routes>
            <Route
                path="/"
                element={<Navigate to={PAGES.dashboard} replace />}
            />

            <Route
                path={PAGES.login}
                element={<LoginPage />}
            />

            <Route
                path={PAGES.passwordRecovery}
                element={<PasswordRecoveryPage />}
            />

            <Route element={<ProtectedRoute />}>

                <Route element={
                    <NotificationsProvider>
                        <Navigation />
                        <Outlet />
                    </NotificationsProvider>
                }>

                    <Route
                        path={PAGES.dashboard}
                        element={<DashboardPage />}
                    />

                    <Route
                        path={PAGES.notifications}
                        element={<NotificationsPage />}
                    />

                </Route>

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
