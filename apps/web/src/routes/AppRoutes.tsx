import { Navigate, Route, Routes } from "react-router";
import { AuthPage } from "../features/auth/AuthPage";
import { HomePage } from "../features/home/HomePage";
import { SettingsPage } from "../features/settings/SettingsPage";
import { WorkspaceHandoff } from "../features/workspace/WorkspaceHandoff";
export function AppRoutes() {
  return (
    <Routes>
      <Route path="/" element={<HomePage />} />
      <Route path="/auth" element={<Navigate to="/sign-in" replace />} />
      <Route path="/sign-in" element={<AuthPage mode="login" />} />
      <Route path="/sign-up" element={<AuthPage mode="register" />} />
      <Route path="/settings" element={<SettingsPage />} />
      <Route path="/workspace" element={<WorkspaceHandoff />} />
      <Route path="/workspace/:id" element={<WorkspaceHandoff />} />
    </Routes>
  );
}
