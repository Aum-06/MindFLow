import { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router";
import { restoreTheme } from "../../lib/theme";

type WorkspaceState = "unavailable" | "empty";

// PRD-02 will replace this boundary with a server-scoped workspace lookup.
export function WorkspaceContent({ state }: { state: WorkspaceState }) {
  return (
    <section className="workspace-card">
      {state === "empty" ? (
        <>
          <label htmlFor="workspace-name">Workspace name</label>
          <input
            id="workspace-name"
            placeholder="e.g. My workspace"
            aria-describedby="workspace-availability"
          />
          <button className="mf-btn" disabled>
            Create workspace
          </button>
          <p id="workspace-availability">
            Workspace creation is coming soon. Your name won’t be saved yet.
          </p>
        </>
      ) : (
        <p>Workspace setup is coming soon. You’ll be able to name and create a workspace here.</p>
      )}
    </section>
  );
}

export function WorkspaceHandoff() {
  const navigate = useNavigate();
  const [status, setStatus] = useState<"loading" | "ready" | "error">("loading");
  const [attempt, setAttempt] = useState(0);
  const [signoutError, setSignoutError] = useState(false);

  useEffect(() => {
    let active = true;
    const controller = new AbortController();
    async function restore() {
      try {
        let response = await fetch("/api/auth/me", { credentials: "same-origin" });
        if (response.status === 401) {
          const refresh = await fetch("/api/auth/refresh", {
            method: "POST",
            credentials: "same-origin",
            headers: { "Content-Type": "application/json", "X-MindFlow-Request": "1" },
            body: "{}",
          });
          if (refresh.status === 401) {
            if (active) navigate("/sign-in", { replace: true });
            return;
          }
          if (!refresh.ok) throw new Error("Refresh failed");
          response = await fetch("/api/auth/me", { credentials: "same-origin" });
        }
        if (response.status === 401) {
          if (active) navigate("/sign-in", { replace: true });
          return;
        }
        if (!response.ok) throw new Error("Session check failed");
        if (active) {
          setStatus("ready");
          void restoreTheme(controller.signal);
        }
      } catch {
        if (active) setStatus("error");
      }
    }
    void restore();
    return () => {
      active = false;
      controller.abort();
    };
  }, [attempt, navigate]);

  async function signOut() {
    try {
      const response = await fetch("/api/auth/logout", {
        method: "POST",
        credentials: "same-origin",
        headers: { "Content-Type": "application/json", "X-MindFlow-Request": "1" },
        body: "{}",
      });
      if (!response.ok && response.status !== 401) throw new Error("Sign out failed");
      navigate("/sign-in", { replace: true });
    } catch {
      setSignoutError(true);
    }
  }

  return (
    <main className="mf-app">
      <header className="mf-nav">
        <Link className="mf-logo" to="/">
          <span className="mf-mark">✦</span>MindFlow
        </Link>
        {status === "ready" && (
          <nav className="mf-nav-links" aria-label="Account">
            <Link to="/settings">Settings</Link>
            <button className="mf-text-button" onClick={() => void signOut()}>
              Sign out
            </button>
          </nav>
        )}
      </header>
      <div className="workspace-handoff">
        {status === "loading" && <p role="status">Checking your session…</p>}
        {status === "error" && (
          <>
            <p role="alert">Could not check your session. Please try again.</p>
            <button
              className="mf-btn"
              onClick={() => {
                setStatus("loading");
                setAttempt(attempt + 1);
              }}
            >
              Try again
            </button>
          </>
        )}
        {status === "ready" && (
          <>
            <span className="mf-eyebrow">Your workspace</span>
            <h1>Make space for your ideas.</h1>
            <p>A workspace is where your ideas and information will come together.</p>
            <WorkspaceContent state="unavailable" />
            {signoutError && <p role="alert">Could not sign out. Please try again.</p>}
          </>
        )}
      </div>
    </main>
  );
}
