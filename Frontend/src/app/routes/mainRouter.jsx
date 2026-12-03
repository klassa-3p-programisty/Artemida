import { Routes, Route, Navigate } from "react-router";
import { PAGES } from "./pages";

import LoginPage from "../../pages/LoginPage";
import ProfilePage from "../../pages/ProfilePage";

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

      <Route
        path={PAGES.profile}
        element={<ProfilePage />}
      />
    </Routes>
  );
};