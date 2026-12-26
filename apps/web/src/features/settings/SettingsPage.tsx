import { useEffect, useRef, useState, type FormEvent } from "react";
import { Link, useLocation } from "react-router";
import { applyTheme, currentThemeVersion } from "../../lib/theme";

type Profile = {
  displayName: string | null;
  email: string;
  emailVerifiedAt: string | null;
  theme: "system" | "light" | "dark";
  timezone: string;
};
class SessionExpired extends Error {}
async function request<T>(path: string, body?: unknown, signal?: AbortSignal): Promise<T> {
  const init: RequestInit = {
    method: body === undefined ? "GET" : "POST",
    credentials: "same-origin",
    signal,
    headers:
      body === undefined
        ? undefined
        : { "Content-Type": "application/json", "X-MindFlow-Request": "1" },
    body: body === undefined ? undefined : JSON.stringify(body),
  };
  let response = await fetch(`/api/auth/${path}`, init);
  if (response.status === 401 && path !== "refresh" && path !== "deletion") {
    const refresh = await fetch("/api/auth/refresh", {
      method: "POST",
      credentials: "same-origin",
      signal,
      headers: { "Content-Type": "application/json", "X-MindFlow-Request": "1" },
      body: "{}",
    });
    if (refresh.status === 401) throw new SessionExpired();
    if (!refresh.ok) throw new Error("Session service unavailable");
    if (refresh.ok) response = await fetch(`/api/auth/${path}`, init);
  }
  if (response.status === 401 && path === "profile") throw new SessionExpired();
  if (!response.ok)
    throw new Error("Could not complete the request. Check your details and try again.");
  return response.json() as Promise<T>;
}
export function SettingsPage() {
  const location = useLocation();
  const source = (location.state as { from?: unknown } | null)?.from;
  const backTo =
    typeof source === "string" && /^\/workspace(?:\/[0-9a-f-]+)?$/i.test(source)
      ? source
      : "/workspace";
  const [profile, setProfile] = useState<Profile | null>(null);
  const [loadState, setLoadState] = useState<"loading" | "ready" | "signed-out" | "error">(
    "loading",
  );
  const [attempt, setAttempt] = useState(0);
  const [message, setMessage] = useState("");
  const [password, setPassword] = useState("");
  const [confirmed, setConfirmed] = useState(false);
  const [dialog, setDialog] = useState(false);
  const [deleted, setDeleted] = useState(false);
  const [busy, setBusy] = useState(false);
  const dialogRef = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    if (dialog) dialogRef.current?.showModal();
  }, [dialog]);
  function closeDialog() {
    setDialog(false);
    setPassword("");
    setConfirmed(false);
  }
  useEffect(() => {
    let active = true;
    const controller = new AbortController();
    const timeout = window.setTimeout(() => {
      if (!active) return;
      active = false;
      controller.abort();
      setLoadState("error");
    }, 15000);
    setLoadState("loading");
    const version = currentThemeVersion();
    void (async () => {
      try {
        const data = await request<Profile>("profile", undefined, controller.signal);
        if (!active) return;
        setProfile(data);
        setLoadState("ready");
        if (version === currentThemeVersion()) applyTheme(data.theme);
      } catch (error) {
        if (active) setLoadState(error instanceof SessionExpired ? "signed-out" : "error");
      } finally {
        window.clearTimeout(timeout);
      }
    })();
    return () => {
      active = false;
      controller.abort();
      window.clearTimeout(timeout);
    };
  }, [attempt]);
  async function save(event: FormEvent) {
    event.preventDefault();
    if (!profile) return;
    setBusy(true);
    setMessage("");
    try {
      await request("profile", {
        displayName: profile.displayName?.trim() || null,
        theme: profile.theme,
        timezone: profile.timezone,
      });
      applyTheme(profile.theme);
      setMessage("Settings saved.");
    } catch {
      setMessage("Could not save settings. Check your values and try again.");
    } finally {
      setBusy(false);
    }
  }
  async function others() {
    setBusy(true);
    setMessage("");
    try {
      await request("sessions/others", {});
      setMessage("Other sessions signed out.");
    } catch {
      setMessage("Could not sign out other sessions. Try again.");
    } finally {
      setBusy(false);
    }
  }
  async function remove(event: FormEvent) {
    event.preventDefault();
    setBusy(true);
    setMessage("");
    try {
      await request("refresh", {});
      await request("deletion", { password, confirm: confirmed });
      setDeleted(true);
      setDialog(false);
      setPassword("");
    } catch {
      setMessage("Could not request deletion. Check your password and try again.");
    } finally {
      setBusy(false);
    }
  }
  return (
    <main className="mf-app">
      <header className="mf-nav">
        <Link className="mf-logo" to={deleted ? "/" : backTo}>
          <span className="mf-mark">✦</span>MindFlow
        </Link>
      </header>
      <div className="settings">
        {!deleted && (
          <Link className="settings-back" to={backTo}>
            ← Back to workspace
          </Link>
        )}
        <h1>Settings</h1>
        <p>Manage your profile and account.</p>
        {deleted ? (
          <section className="settings-card">
            <h2>Deletion requested</h2>
            <p>Your account is disabled and your data is retained while your request is pending.</p>
            <Link to="/">Return home</Link>
          </section>
        ) : loadState === "loading" ? (
          <p role="status">Loading your settings…</p>
        ) : loadState === "signed-out" ? (
          <p>
            Please sign in to view settings. <Link to="/sign-in">Sign in</Link>
          </p>
        ) : loadState === "error" ? (
          <div>
            <p role="alert">Could not load settings. Please try again.</p>
            <button className="mf-btn" onClick={() => setAttempt((value) => value + 1)}>
              Try again
            </button>
          </div>
        ) : profile ? (
          <div className="settings-layout">
            <nav aria-label="Settings sections">
              <a href="#profile">Profile</a>
              <a href="#preferences">Preferences</a>
              <a href="#account">Account</a>
            </nav>
            <div>
              <form onSubmit={(event) => void save(event)}>
                <section id="profile" className="settings-card">
                  <h2>Profile</h2>
                  <label htmlFor="displayName">Display name</label>
                  <input
                    id="displayName"
                    maxLength={100}
                    value={profile.displayName ?? ""}
                    onChange={(e) => setProfile({ ...profile, displayName: e.target.value })}
                  />
                  <p>Email</p>
                  <strong>{profile.email}</strong> ·{" "}
                  {profile.emailVerifiedAt ? "Verified" : "Not verified"}
                  <p>Your email address and verification status are read-only.</p>
                </section>
                <section id="preferences" className="settings-card">
                  <h2>Preferences</h2>
                  <label htmlFor="theme">Theme</label>
                  <select
                    id="theme"
                    value={profile.theme}
                    onChange={(e) =>
                      setProfile({ ...profile, theme: e.target.value as Profile["theme"] })
                    }
                  >
                    <option value="system">System</option>
                    <option value="light">Light</option>
                    <option value="dark">Dark</option>
                  </select>
                  <label htmlFor="timezone">Time zone</label>
                  <input
                    id="timezone"
                    required
                    value={profile.timezone}
                    onChange={(e) => setProfile({ ...profile, timezone: e.target.value })}
                  />
                  <p>Use an IANA time zone, such as UTC or America/New_York.</p>
                  <button className="mf-btn" disabled={busy}>
                    Save settings
                  </button>
                </section>
              </form>
              <section id="account" className="settings-card">
                <h2>Account</h2>
                <h3>Other sessions</h3>
                <p>Sign out on your other devices and browsers. You’ll stay signed in here.</p>
                <button type="button" disabled={busy} onClick={() => void others()}>
                  Sign out all other sessions
                </button>
              </section>
              <section className="settings-card">
                <h2>Request account deletion</h2>
                <p>
                  Your access will end and your data will be retained while your request is pending.
                  Shared workspace data will be preserved.
                </p>
                <button
                  type="button"
                  onClick={() => {
                    setMessage("");
                    setDialog(true);
                  }}
                >
                  Request deletion
                </button>
              </section>
              {dialog && (
                <dialog
                  ref={dialogRef}
                  className="settings-card"
                  aria-labelledby="delete-title"
                  onCancel={(event) => {
                    event.preventDefault();
                    closeDialog();
                  }}
                >
                  <h2 id="delete-title">Request account deletion?</h2>
                  {message && <p role="alert">{message}</p>}
                  <p>You will be signed out everywhere.</p>
                  <form onSubmit={(event) => void remove(event)}>
                    <label htmlFor="confirm-password">Confirm your password</label>
                    <input
                      id="confirm-password"
                      type="password"
                      autoComplete="current-password"
                      required
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                    />
                    <label>
                      <input
                        type="checkbox"
                        checked={confirmed}
                        onChange={(e) => setConfirmed(e.target.checked)}
                      />{" "}
                      I understand that my account will be disabled.
                    </label>
                    <button disabled={!confirmed || busy}>Confirm deletion</button>{" "}
                    <button type="button" onClick={closeDialog}>
                      Cancel
                    </button>
                  </form>
                </dialog>
              )}
            </div>
          </div>
        ) : null}
        {message && !dialog && <p role="status">{message}</p>}
      </div>
    </main>
  );
}
