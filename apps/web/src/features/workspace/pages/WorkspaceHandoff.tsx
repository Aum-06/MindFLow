import { useEffect, useRef, useState, type FormEvent } from "react";
import { Link, useLocation, useNavigate, useParams } from "react-router";
import { WorkspacePicker } from "../components/WorkspacePicker";
import type { AccountProfile, Workspace } from "../types";
import { applyTheme, restoreTheme, type Theme } from "../../../shared/theme/theme";
import { SignedOut, request, jsonPost } from "../api/workspace-api";
import { Library } from "../../library/Library";

type View = "loading" | "empty" | "chooser" | "home" | "error" | "missing";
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
  const [signingOut, setSigningOut] = useState(false);
  const [dark, setDark] = useState(isDarkTheme);
  const [creating, setCreating] = useState(false);
  const [editing, setEditing] = useState(false);
  const [saveUncertain, setSaveUncertain] = useState(false);
  const [saved, setSaved] = useState(false);
  const submitting = useRef(false);
  const currentPath = useRef(location.pathname);
  const generation = useRef(0);
  currentPath.current = location.pathname;

  useEffect(() => {
    generation.current += 1;
    setEditing(false);
    setSaveUncertain(false);
    setCreating(false);
    setSaved(false);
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
      generation.current += 1;
      active = false;
      controller.abort();
      window.clearTimeout(timeout);
    };
  }, [id, attempt, navigate]);

  const conflict = !!profile && !!workspaceUser && profile.user !== workspaceUser;
  const pageView =
    view === "loading" ||
    (view === "home" && workspace?.id !== id) ||
    (view !== "error" && profileStatus === "loading")
      ? "loading"
      : view === "error" || profileStatus === "error" || conflict
        ? "error"
        : view;
  const visibleProfile = profile && workspaceUser && !conflict ? profile.account : null;

  useEffect(() => {
    if (!profile || !workspaceUser || conflict || pageView === "loading" || pageView === "error")
      return;
    const key = `mindflow.workspace.${profile.user}`;
    try {
      if (pageView === "home" && workspace) localStorage.setItem(key, workspace.id);
      else if (!id && pageView === "chooser" && !location.state?.choose) {
        const remembered = localStorage.getItem(key);
        if (remembered && items.some((item) => item.id === remembered)) {
          navigate(`/workspace/${encodeURIComponent(remembered)}`, {
            replace: true,
            state: { restored: true },
          });
        } else if (remembered) localStorage.removeItem(key);
      }
    } catch {
      // Storage is optional; the chooser remains available.
    }
    if (pageView === "missing" && location.state?.restored) {
      try {
        localStorage.removeItem(key);
      } catch {
        /* Storage is optional. */
      }
      navigate("/workspace", { replace: true, state: { choose: true } });
    }
  }, [profile, workspaceUser, conflict, pageView, workspace, items, location.state, navigate, id]);

  async function create(event: FormEvent) {
    event.preventDefault();
    const startedAt = location.pathname;
    const startedGeneration = generation.current;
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
        pageView === "empty" ? "/api/workspaces/first" : "/api/workspaces",
        {
          ...jsonPost({
            name: name.trim(),
            ...(description.trim() ? { description: description.trim() } : {}),
          }),
          headers: {
            "Content-Type": "application/json",
            "X-MindFlow-Request": "1",
            "X-MindFlow-Expected-User": profile!.user,
          },
        },
      );
      if (currentPath.current !== startedAt || generation.current !== startedGeneration) return;
      if (response.status === 400) {
        setError("Check the workspace name and description.");
        return;
      }
      if (response.status === 409 && pageView === "empty") {
        setAttempt((n) => n + 1);
        return;
      }
      if (!response.ok) throw new Error("Creation failed");
      if (response.headers?.get("X-MindFlow-User") !== profile?.user)
        throw new Error("Identity changed");
      const created = (await response.json()) as Workspace;
      if (currentPath.current !== startedAt || generation.current !== startedGeneration) return;
      navigate(`/workspace/${encodeURIComponent(created.id)}`, { replace: true });
    } catch (err) {
      if (currentPath.current !== startedAt || generation.current !== startedGeneration) return;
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
  async function saveSettings(event: FormEvent) {
    event.preventDefault();
    const startedAt = location.pathname;
    const startedGeneration = generation.current;
    if (submitting.current || !workspace || !profile || conflict) return;
    if (!name.trim()) {
      setError("Enter a workspace name.");
      return;
    }
    submitting.current = true;
    setBusy(true);
    setError("");
    try {
      const response = await request(`/api/workspaces/${encodeURIComponent(workspace.id)}`, {
        ...jsonPost({ name: name.trim(), description: description.trim() || null }),
        method: "PATCH",
        headers: {
          "Content-Type": "application/json",
          "X-MindFlow-Request": "1",
          "X-MindFlow-Expected-User": profile.user,
        },
      });
      if (currentPath.current !== startedAt || generation.current !== startedGeneration) return;
      if (response.status === 400) {
        setError("Check the workspace name and description.");
        return;
      }
      if (response.status === 404) {
        const detail = await request(`/api/workspaces/${encodeURIComponent(workspace.id)}`);
        if (currentPath.current !== startedAt || generation.current !== startedGeneration) return;
        if (detail.status === 404 || detail.status === 400) {
          setWorkspace(null);
          setView("missing");
          return;
        }
        if (!detail.ok || detail.headers?.get("X-MindFlow-User") !== profile.user)
          throw new Error("Unconfirmed");
        setError("You can no longer change these workspace settings.");
        return;
      }
      if (!response.ok || response.headers?.get("X-MindFlow-User") !== profile.user)
        throw new Error("Unconfirmed");
      const updated = (await response.json()) as Workspace;
      if (currentPath.current !== startedAt || generation.current !== startedGeneration) return;
      setWorkspace(updated);
      setEditing(false);
      setSaved(true);
    } catch (err) {
      if (currentPath.current !== startedAt || generation.current !== startedGeneration) return;
      if (err instanceof SignedOut) navigate("/sign-in", { replace: true });
      else {
        setError("We couldn't confirm your changes. Reload server values before trying again.");
        setSaveUncertain(true);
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
    applyTheme(next);
    setDark(next === "dark");
    try {
      const response = await request("/api/auth/theme", jsonPost({ theme: next }));
      if (!response.ok) throw new Error("Theme save failed");
    } catch (err) {
      if (err instanceof SignedOut) navigate("/sign-in", { replace: true });
      else {
        try {
          const response = await request("/api/auth/theme");
          const data: unknown = response.ok ? await response.json() : null;
          if (data && typeof data === "object" && "theme" in data && data.theme === next) {
            applyTheme(next);
            setDark(next === "dark");
          } else setError("Theme changed on this device, but could not sync.");
        } catch (readError) {
          if (readError instanceof SignedOut) navigate("/sign-in", { replace: true });
          else setError("Theme changed on this device, but could not sync.");
        }
      }
    } finally {
      setThemeBusy(false);
    }
  }
  async function signOut() {
    if (signingOut) return;
    setSigningOut(true);
    try {
      const response = await fetch("/api/auth/logout", {
        credentials: "same-origin",
        ...jsonPost({}),
      });
      if (!response.ok && response.status !== 401) throw new Error();
      navigate("/sign-in", { replace: true });
    } catch {
      setSigningOut(false);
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
                if (
                  event.relatedTarget &&
                  !event.currentTarget.contains(event.relatedTarget as Node)
                )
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
      <div
        className={`workspace-handoff${pageView === "home" && editing ? " workspace-handoff-settings" : ""}`}
      >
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
        {(pageView === "empty" || (pageView === "chooser" && creating)) && (
          <>
            <span className="mf-eyebrow">
              {visibleProfile?.displayName?.trim()
                ? `Welcome, ${visibleProfile.displayName.trim()}`
                : "Your workspace"}
            </span>
            <h1>{pageView === "empty" ? "Make space for your ideas." : "Create a workspace."}</h1>
            <p>
              {pageView === "empty"
                ? "A workspace is where your ideas and information will come together. Start by giving yours a name."
                : "Give your new space a name. You can add a description, too."}
            </p>
            <form className="workspace-card" onSubmit={(event) => void create(event)}>
              <label htmlFor="workspace-name">Workspace name</label>
              <input
                id="workspace-name"
                disabled={busy}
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
                disabled={busy}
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
                  disabled={busy}
                  onClick={() => {
                    setError("");
                    setUncertain(false);
                    setCreating(false);
                    setAttempt((n) => n + 1);
                  }}
                >
                  Check workspaces
                </button>
              )}
              {pageView === "chooser" && (
                <button
                  type="button"
                  className="workspace-secondary"
                  disabled={busy}
                  onClick={() => setCreating(false)}
                >
                  Cancel
                </button>
              )}
            </form>
          </>
        )}
        {pageView === "chooser" && !creating && (
          <>
            <span className="mf-eyebrow">
              {visibleProfile?.displayName?.trim()
                ? `Welcome back, ${visibleProfile.displayName.trim()}`
                : "Your workspaces"}
            </span>
            <h1>Choose a workspace.</h1>
            <p>Open a space to pick up where you left off.</p>
            <WorkspacePicker items={items} />
            <button
              type="button"
              className="workspace-secondary"
              onClick={() => {
                setName("");
                setDescription("");
                setCreating(true);
              }}
            >
              Create workspace
            </button>
          </>
        )}
        {pageView === "home" && workspace && (
          <>
            {!editing && (
              <>
                <span className="mf-eyebrow">
                  {visibleProfile?.displayName?.trim()
                    ? `Welcome back, ${visibleProfile.displayName.trim()}`
                    : "Your workspace"}
                </span>
                <div className="workspace-heading">
                  <div>
                    <h1>{workspace.name}</h1>
                    <p>Your space for ideas and information.</p>
                  </div>
                  <div className="workspace-heading-actions">
                    <Link className="workspace-action" to="/workspace" state={{ choose: true }}>
                      Switch workspace <span aria-hidden="true">↗</span>
                    </Link>
                    {workspace.role === "Owner" && (
                      <button
                        type="button"
                        className="workspace-action"
                        onClick={() => {
                          setName(workspace.name);
                          setDescription(workspace.description ?? "");
                          setError("");
                          setSaved(false);
                          setEditing(true);
                        }}
                      >
                        Workspace settings
                      </button>
                    )}
                  </div>
                </div>
                {saved && <p role="status">Workspace details saved.</p>}
                {profile && !signingOut && (
                  <Library
                    key={`${workspace.id}:${profile.user}`}
                    workspaceId={workspace.id}
                    user={profile.user}
                    canUpload={workspace.role !== "Viewer"}
                  />
                )}
              </>
            )}
            {editing && (
              <>
                <button
                  type="button"
                  className="settings-back workspace-back"
                  disabled={busy}
                  onClick={() => {
                    setEditing(false);
                    setError("");
                  }}
                >
                  ← Back to workspace
                </button>
                <span className="mf-eyebrow">Workspace settings</span>
                <h1>Make this space yours.</h1>
                <p>Update the details for your current workspace.</p>
                <form className="workspace-card" onSubmit={(event) => void saveSettings(event)}>
                  <div className="workspace-settings-head">
                    <div>
                      <h2>Workspace details</h2>
                      <p>These details identify your workspace.</p>
                    </div>
                    <span className="workspace-icon" aria-hidden="true">
                      ✦
                    </span>
                  </div>
                  <label htmlFor="settings-name">Workspace name</label>
                  <input
                    id="settings-name"
                    disabled={busy}
                    value={name}
                    onChange={(event) => setName(event.target.value)}
                    maxLength={100}
                    required
                  />
                  <small>A name between 1 and 100 characters.</small>
                  <label htmlFor="settings-description">Description (optional)</label>
                  <textarea
                    id="settings-description"
                    disabled={busy}
                    value={description}
                    onChange={(event) => setDescription(event.target.value)}
                    maxLength={2000}
                  />
                  <small>Up to 2,000 characters. Leave blank to remove it.</small>
                  <button className="mf-btn" disabled={busy || saveUncertain}>
                    {busy ? "Saving…" : "Save changes"}
                  </button>
                  <button
                    type="button"
                    className="workspace-secondary"
                    disabled={busy}
                    onClick={() => {
                      setEditing(false);
                      setError("");
                    }}
                  >
                    Cancel
                  </button>
                  {saveUncertain && (
                    <button
                      type="button"
                      className="workspace-secondary"
                      onClick={() => {
                        setSaveUncertain(false);
                        setEditing(false);
                        setError("");
                        setAttempt((n) => n + 1);
                      }}
                    >
                      Reload server values
                    </button>
                  )}
                </form>
              </>
            )}
          </>
        )}
        {error && pageView !== "empty" && !(pageView === "chooser" && creating) && (
          <p role="alert">{error}</p>
        )}
      </div>
    </main>
  );
}
