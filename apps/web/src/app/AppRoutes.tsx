import { useLayoutEffect } from "react";
import { Link, Navigate, Route, Routes, useLocation } from "react-router";
import { AuthPage } from "../features/auth/pages/AuthPage";
import { HomePage } from "../features/home/pages/HomePage";
import { SettingsPage } from "../features/settings/pages/SettingsPage";
import { WorkspaceHandoff } from "../features/workspace/pages/WorkspaceHandoff";
import { Brand } from "../shared/Brand";

const titles: Record<string, string> = {
  "/": "Your knowledge workspace",
  "/sign-in": "Sign in",
  "/sign-up": "Create account",
  "/settings": "Settings",
  "/workspace": "Workspace",
};

export function AppRoutes() {
  const { pathname } = useLocation();
  useLayoutEffect(() => {
    const route = pathname.startsWith("/workspace/") ? "/workspace" : pathname;
    document.title = `${titles[route] ?? "Page not found"} · MindFlow`;
    if (!window.location.hash) window.scrollTo({ top: 0, behavior: "instant" });
  }, [pathname]);
  return (
    <Routes>
      <Route path="/" element={<HomePage />} />
      <Route path="/auth" element={<Navigate to="/sign-in" replace />} />
      <Route path="/sign-in" element={<AuthPage mode="login" />} />
      <Route path="/sign-up" element={<AuthPage mode="register" />} />
      <Route path="/settings" element={<SettingsPage />} />
      <Route path="/workspace" element={<WorkspaceHandoff />} />
      <Route path="/workspace/:id" element={<WorkspaceHandoff />} />
      <Route
        path="*"
        element={
          <main className="mf-app">
            <header className="mf-nav">
              <Brand />
            </header>
            <section className="mf-form">
              <h1>Page not found</h1>
              <p>Check the address or return to the home page.</p>
              <Link to="/" className="mf-btn mf-submit">
                Back home
              </Link>
            </section>
          </main>
        }
      />
    </Routes>
  );
}
