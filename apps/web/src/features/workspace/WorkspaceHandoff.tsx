import { useEffect, useRef, useState, type FormEvent } from "react";
import { Link, useLocation, useNavigate, useParams } from "react-router";
import { applyTheme, restoreTheme, type Theme } from "../../lib/theme";

type Workspace = { id: string; name: string; description: string | null };
type AccountProfile = { displayName: string | null; email: string };
type View = "loading" | "empty" | "chooser" | "home" | "error" | "missing";
class SignedOut extends Error {}

async function request(path: string, init: RequestInit = {}) {
  const options = { ...init, credentials: "same-origin" as const };
  let response = await fetch(path, options);
  if (response.status === 401) {
    const refresh = await fetch("/api/auth/refresh", {
      method: "POST",
      credentials: "same-origin",
      headers: { "Content-Type": "application/json", "X-MindFlow-Request": "1" },
      body: "{}",
    });
    if (refresh.status === 401) throw new SignedOut();
    if (!refresh.ok) throw new Error("Session renewal failed");
    response = await fetch(path, options);
    if (response.status === 401) throw new SignedOut();
  }
  return response;
}
const jsonPost = (body: unknown): RequestInit => ({
  method: "POST",
  headers: { "Content-Type": "application/json", "X-MindFlow-Request": "1" },
  body: JSON.stringify(body),
});
function isDarkTheme() {
  return (
    document.documentElement.dataset.theme === "dark" ||
    (document.documentElement.dataset.theme !== "light" &&
      !!window.matchMedia?.("(prefers-color-scheme: dark)").matches)
  );
}
function initials(profile: AccountProfile) {
  const parts = (profile.displayName?.trim() || profile.email.split("@")[0] || "").split(/\s+/);
  return (
    parts
      .slice(0, 2)
      .map((part) => Array.from(part)[0] ?? "")
      .join("")
      .toLocaleUpperCase() || "•"
  );
}

export function WorkspaceHandoff() {
  const navigate = useNavigate();
  const location = useLocation();
  const { id } = useParams();
  const [view, setView] = useState<View>("loading");
  const [items, setItems] = useState<Workspace[]>([]);
  const [workspace, setWorkspace] = useState<Workspace | null>(null);
  const [profile, setProfile] = useState<{ account: AccountProfile; user: string } | null>(null);
  const [profileStatus, setProfileStatus] = useState<"loading" | "ready" | "error">("loading");
  const [workspaceUser, setWorkspaceUser] = useState<string | null>(null);
  const [attempt, setAttempt] = useState(0);
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [error, setError] = useState("");
  const [uncertain, setUncertain] = useState(false);
  const [busy, setBusy] = useState(false);
  const [themeBusy, setThemeBusy] = useState(false);
  const [dark, setDark] = useState(isDarkTheme);
  const submitting = useRef(false);

  useEffect(() => {
    let active = true;
    const controller = new AbortController();
    let workspaceComplete = false;
    let profileComplete = false;
    const timeout = window.setTimeout(() => {
      if (!active) return;
      active = false;
      controller.abort();
      setWorkspace(null);
      setProfile(null);
      setProfileStatus("error");
      setView("error");
    }, 15000);
    function clearCompletedTimeout() {
      if (workspaceComplete && profileComplete) window.clearTimeout(timeout);
    }
    setView("loading");
    setWorkspace(null);
    setProfile(null);
    setProfileStatus("loading");
    setWorkspaceUser(null);
    void request("/api/auth/profile", { signal: controller.signal })
      .then(async (result) => {
        if (!result.ok) throw new Error("Profile lookup failed");
        const user = result.headers?.get("X-MindFlow-User");
        const data: unknown = await result.json();
        if (
          active &&
          user &&
          data &&
          typeof data === "object" &&
          "email" in data &&
          typeof data.email === "string" &&
          "displayName" in data &&
          (data.displayName === null || typeof data.displayName === "string")
        ) {
          setProfile({ account: data as AccountProfile, user });
          setProfileStatus("ready");
        } else if (active) setProfileStatus("error");
      })
      .catch((error: unknown) => {
        if (active && error instanceof SignedOut) {
          active = false;
          controller.abort();
          setWorkspace(null);
          setItems([]);
          setProfile(null);
          setView("loading");
          navigate("/sign-in", { replace: true });
        } else if (active) setProfileStatus("error");
      })
      .finally(() => {
        profileComplete = true;
        clearCompletedTimeout();
      });
    void (async () => {
      try {
        const response = await request(
          id ? `/api/workspaces/${encodeURIComponent(id)}` : "/api/workspaces",
          { signal: controller.signal },
        );
        if (!active) return;
        const responseUser = response.headers?.get("X-MindFlow-User") ?? null;
        if (response.ok && !responseUser) throw new Error("Workspace identity unavailable");
        setWorkspaceUser(responseUser);
        if (id && (response.status === 400 || response.status === 404)) {
          setView("missing");
          void restoreTheme(controller.signal).then(() => {
            if (active) setDark(isDarkTheme());
          });
          return;
        }
        if (!response.ok) throw new Error("Workspace lookup failed");
        const data: unknown = await response.json();
        if (!active) return;
        if (id) {
          setWorkspace(data as Workspace);
          setView("home");
        } else {
          const list = data as Workspace[];
          if (!Array.isArray(list)) throw new Error("Invalid list");
          setItems(list);
          setView(list.length ? "chooser" : "empty");
        }
        void restoreTheme(controller.signal).then(() => {
          if (active) setDark(isDarkTheme());
        });
      } catch (err) {
        if (!active) return;
        if (err instanceof SignedOut) navigate("/sign-in", { replace: true });
        else setView("error");
      }
    })().finally(() => {
      workspaceComplete = true;
      clearCompletedTimeout();
    });
    return () => {
      active = false;
      controller.abort();
      window.clearTimeout(timeout);
    };
  }, [id, attempt, navigate]);

  const conflict = !!profile && !!workspaceUser && profile.user !== workspaceUser;
  const pageView =
    view === "loading" || (view !== "error" && profileStatus === "loading")
      ? "loading"
      : view === "error" || profileStatus === "error" || conflict
        ? "error"
        : view;
  const visibleProfile = profile && workspaceUser && !conflict ? profile.account : null;

  async function create(event: FormEvent) {
    event.preventDefault();
    if (submitting.current) return;
    if (!name.trim()) {
      setError("Enter a workspace name.");
      return;
    }
    submitting.current = true;
    setBusy(true);
    setError("");
    setUncertain(false);
    try {
      const response = await request(
        "/api/workspaces/first",
        jsonPost({
          name: name.trim(),
          ...(description.trim() ? { description: description.trim() } : {}),
        }),
      );
      if (response.status === 400) {
        setError("Check the workspace name and description.");
        return;
      }
      if (response.status === 409) {
        setAttempt((n) => n + 1);
        return;
      }
      if (!response.ok) throw new Error("Creation failed");
      const created = (await response.json()) as Workspace;
      navigate(`/workspace/${encodeURIComponent(created.id)}`, { replace: true });
    } catch (err) {
      if (err instanceof SignedOut) navigate("/sign-in", { replace: true });
      else {
        setError(
          "We couldn't confirm creation. Check your workspaces before trying again to avoid a duplicate.",
        );
        setUncertain(true);
      }
    } finally {
      submitting.current = false;
      setBusy(false);
    }
  }
  async function changeTheme() {
    if (themeBusy) return;
    setThemeBusy(true);
    setError("");
    const next: Theme = dark ? "light" : "dark";
    try {
      const response = await request("/api/auth/theme", jsonPost({ theme: next }));
      if (!response.ok) throw new Error("Theme save failed");
      applyTheme(next);
      setDark(next === "dark");
    } catch (err) {
      if (err instanceof SignedOut) navigate("/sign-in", { replace: true });
      else setError("Could not save your theme. Please try again.");
    } finally {
      setThemeBusy(false);
    }
  }
  async function signOut() {
    try {
      const response = await fetch("/api/auth/logout", {
        credentials: "same-origin",
        ...jsonPost({}),
      });
      if (!response.ok && response.status !== 401) throw new Error();
      navigate("/sign-in", { replace: true });
    } catch {
      setError("Could not sign out. Please try again.");
    }
  }

  return (
    <main className="mf-app">
      <header className="mf-nav">
        <Link className="mf-logo" to={id ? `/workspace/${encodeURIComponent(id)}` : "/workspace"}>
          <span className="mf-mark">✦</span>MindFlow
        </Link>
        {pageView !== "loading" && (
          <nav className="mf-nav-links" aria-label="Account">
            <button
              className="workspace-theme"
              onClick={() => void changeTheme()}
              disabled={themeBusy}
              aria-label={dark ? "Switch to light theme" : "Switch to dark theme"}
              title={dark ? "Switch to light theme" : "Switch to dark theme"}
            >
              {dark ? (
                <svg viewBox="0 0 24 24" aria-hidden="true">
                  <circle cx="12" cy="12" r="4" />
                  <path d="M12 2v2m0 16v2M4.93 4.93l1.42 1.42m11.3 11.3 1.42 1.42M2 12h2m16 0h2M4.93 19.07l1.42-1.42m11.3-11.3 1.42-1.42" />
                </svg>
              ) : (
                <svg viewBox="0 0 24 24" aria-hidden="true">
                  <path d="M20.9 13A9 9 0 0 1 11 3.1 9 9 0 1 0 20.9 13Z" />
                </svg>
              )}
            </button>
            <details
              className="profile-menu"
              onBlur={(event) => {
                if (!event.currentTarget.contains(event.relatedTarget as Node | null))
                  event.currentTarget.open = false;
              }}
              onKeyDown={(event) => {
                if (event.key === "Escape") {
                  event.currentTarget.open = false;
                  event.currentTarget.querySelector("summary")?.focus();
                }
              }}
            >
              <summary aria-label="Profile" title="Profile">
                {visibleProfile ? (
                  <span className="profile-avatar" aria-hidden="true">
                    {initials(visibleProfile)}
                  </span>
                ) : (
                  <svg viewBox="0 0 24 24" aria-hidden="true">
                    <circle cx="12" cy="8" r="3.5" />
                    <path d="M5 20a7 7 0 0 1 14 0" />
                  </svg>
                )}
              </summary>
              <div className="profile-menu-items">
                {visibleProfile && (
                  <div className="profile-menu-identity">
                    <strong>{visibleProfile.displayName?.trim() || "Your account"}</strong>
                    <span>{visibleProfile.email}</span>
                  </div>
                )}
                <Link to="/settings" state={{ from: location.pathname }}>
                  Settings
                </Link>
                <button type="button" onClick={() => void signOut()}>
                  Sign out
                </button>
              </div>
            </details>
          </nav>
        )}
      </header>
      <div className="workspace-handoff">
        {pageView === "loading" && <p role="status">Loading your workspace…</p>}
        {pageView === "error" && (
          <>
            <h1>We couldn’t load your workspace{id ? "" : "s"}.</h1>
            <div className="workspace-card">
              <p role="alert">Please check your connection and try again.</p>
              <button className="mf-btn" onClick={() => setAttempt((n) => n + 1)}>
                Try again
              </button>
            </div>
          </>
        )}
        {pageView === "missing" && (
          <>
            <h1>Workspace unavailable.</h1>
            <div className="workspace-card">
              <p role="alert">This workspace may no longer be available to you.</p>
              <Link className="mf-btn" to="/workspace">
                View workspaces
              </Link>
            </div>
          </>
        )}
        {pageView === "empty" && (
          <>
            <span className="mf-eyebrow">
              {visibleProfile?.displayName?.trim()
                ? `Welcome, ${visibleProfile.displayName.trim()}`
                : "Your workspace"}
            </span>
            <h1>Make space for your ideas.</h1>
            <p>
              A workspace is where your ideas and information will come together. Start by giving
              yours a name.
            </p>
            <form className="workspace-card" onSubmit={(event) => void create(event)}>
              <label htmlFor="workspace-name">Workspace name</label>
              <input
                id="workspace-name"
                value={name}
                onChange={(e) => setName(e.target.value)}
                maxLength={100}
                required
                placeholder="e.g. My workspace"
              />
              <small>You can change this later. Up to 100 characters.</small>
              <label htmlFor="workspace-description">Description (optional)</label>
              <textarea
                id="workspace-description"
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                maxLength={2000}
                placeholder="What will you use this space for?"
              />
              <small>Up to 2,000 characters.</small>
              {error && <p role="alert">{error}</p>}
              <button className="mf-btn" disabled={busy || uncertain}>
                {busy ? "Creating…" : "Create workspace"}
              </button>
              {uncertain && (
                <button
                  type="button"
                  className="workspace-secondary"
                  onClick={() => {
                    setError("");
                    setUncertain(false);
                    setAttempt((n) => n + 1);
                  }}
                >
                  Check workspaces
                </button>
              )}
            </form>
          </>
        )}
        {pageView === "chooser" && (
          <>
            <span className="mf-eyebrow">
              {visibleProfile?.displayName?.trim()
                ? `Welcome back, ${visibleProfile.displayName.trim()}`
                : "Your workspaces"}
            </span>
            <h1>Choose a workspace.</h1>
            <p>Open a space to pick up where you left off.</p>
            <section className="workspace-card">
              <h2>Available to you</h2>
              <p>Select a workspace to continue.</p>
              {items.map((item) => (
                <Link
                  key={item.id}
                  className="workspace-choice"
                  to={`/workspace/${encodeURIComponent(item.id)}`}
                >
                  <strong>{item.name}</strong>
                  {item.description && <small>{item.description}</small>}
                </Link>
              ))}
            </section>
          </>
        )}
        {pageView === "home" && workspace && (
          <>
            <span className="mf-eyebrow">
              {visibleProfile?.displayName?.trim()
                ? `Welcome back, ${visibleProfile.displayName.trim()}`
                : "Your workspace"}
            </span>
            <h1>{workspace.name}</h1>
            <p>Your space for ideas and information.</p>
            <section className="workspace-card">
              <span className="workspace-icon" aria-hidden="true">
                ✦
              </span>
              <h2>A home for your knowledge</h2>
              <p>
                Knowledge features are coming soon. You’ll be able to bring your information
                together here.
              </p>
            </section>
          </>
        )}
        {error && pageView !== "empty" && <p role="alert">{error}</p>}
      </div>
    </main>
  );
}
