import { useEffect, useRef, useState, type FormEvent } from "react";
import { Monitor, Moon, Palette, Shield, Sun, UserRound } from "lucide-react";
import { Brand } from "../../../shared/Brand";
import { Link, useLocation } from "react-router";
import { applyTheme, currentThemeVersion } from "../../../shared/theme/theme";
import { SessionExpired, request } from "../api/settings-api";

const themes = [
  { id: "system", label: "System", Icon: Monitor },
  { id: "light", label: "Light", Icon: Sun },
  { id: "dark", label: "Dark", Icon: Moon },
] as const;
const zones = ["UTC", ...Intl.supportedValuesOf("timeZone")];
type Profile = {
  displayName: string | null;
  email: string;
  emailVerifiedAt: string | null;
  theme: "system" | "light" | "dark";
  timezone: string;
};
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
  const [action, setAction] = useState<"save" | "sessions" | "delete" | null>(null);
  const busy = action !== null;
  const [feedback, setFeedback] = useState<"save" | "sessions" | "delete">("save");
  const dialogRef = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    if (dialog) dialogRef.current?.showModal();
  }, [dialog]);
  function closeDialog() {
    setDialog(false);
    setMessage("");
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
    setAction("save");
    setFeedback("save");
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
      setAction(null);
    }
  }
  async function others() {
    setAction("sessions");
    setFeedback("sessions");
    setMessage("");
    try {
      await request("sessions/others", {});
      setMessage("Other sessions signed out.");
    } catch {
      setMessage("Could not sign out other sessions. Try again.");
    } finally {
      setAction(null);
    }
  }
  async function remove(event: FormEvent) {
    event.preventDefault();
    setAction("delete");
    setFeedback("delete");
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
      setAction(null);
    }
  }
  return (
    <main className="mf-app">
      <header className="mf-nav">
        <Brand to={deleted ? "/" : backTo} />
        {!deleted && (
          <Link className="settings-back" to={backTo}>
            ← Back to workspace
          </Link>
        )}
      </header>
      <div className="settings">
        <div className="settings-intro">
          <h1>Settings</h1>
          <p>Manage your profile, preferences, and account.</p>
        </div>
        {deleted ? (
          <section className="settings-card">
            <h2>Deletion requested</h2>
            <p>Your account is disabled and your data is retained while your request is pending.</p>
            <Link to="/">Return home</Link>
          </section>
        ) : loadState === "loading" ? (
          <p className="mf-loading" role="status">
            Loading your settings…
          </p>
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
            <nav className="settings-nav" aria-label="Settings sections">
              <a href="#profile">
                <UserRound />
                Profile
              </a>
              <a href="#preferences">
                <Palette />
                Preferences
              </a>
              <a href="#account">
                <Shield />
                Account
              </a>
            </nav>
            <div>
              <form onChange={() => setMessage("")} onSubmit={(event) => void save(event)}>
                <section id="profile" className="settings-card">
                  <h2>Profile</h2>
                  <label htmlFor="displayName">Display name</label>
                  <input
                    id="displayName"
                    disabled={busy}
                    autoComplete="name"
                    maxLength={100}
                    value={profile.displayName ?? ""}
                    onChange={(e) => setProfile({ ...profile, displayName: e.target.value })}
                  />
                  <div className="settings-email">
                    <span className="settings-field-label">Email address</span>
                    <div className="settings-email-value">
                      <strong>{profile.email}</strong>
                      <span className="settings-status" data-verified={!!profile.emailVerifiedAt}>
                        {profile.emailVerifiedAt ? "Verified" : "Not verified"}
                      </span>
                    </div>
                  </div>
                </section>
                <section id="preferences" className="settings-card">
                  <h2>Preferences</h2>
                  <fieldset className="settings-theme" disabled={busy}>
                    <legend>Theme</legend>
                    {themes.map(({ id, Icon, label }) => (
                      <label key={id}>
                        <input
                          type="radio"
                          name="theme"
                          value={id}
                          checked={profile.theme === id}
                          onChange={() => setProfile({ ...profile, theme: id })}
                        />
                        <Icon />
                        {label}
                      </label>
                    ))}
                  </fieldset>
                  <label htmlFor="timezone">Time zone</label>
                  <input
                    id="timezone"
                    list="timezones"
                    disabled={busy}
                    aria-describedby="zone-hint"
                    required
                    value={profile.timezone}
                    onChange={(e) => setProfile({ ...profile, timezone: e.target.value })}
                  />
                  <datalist id="timezones">
                    {zones.map((zone) => (
                      <option value={zone} key={zone} />
                    ))}
                  </datalist>
                  <p className="settings-hint" id="zone-hint">
                    Use an IANA time zone, such as UTC or America/New_York.
                  </p>
                </section>
                <div className="settings-save">
                  {feedback === "save" && message && <p role="status">{message}</p>}
                  <button className="mf-btn" disabled={busy}>
                    {action === "save" ? "Saving…" : "Save settings"}
                  </button>
                </div>
              </form>
              <section id="account" className="settings-card">
                <h2>Account</h2>
                <h3>Other sessions</h3>
                <p>Sign out on your other devices and browsers. You’ll stay signed in here.</p>
                <button
                  type="button"
                  className="mf-secondary"
                  disabled={busy}
                  onClick={() => void others()}
                >
                  {action === "sessions" ? "Signing out…" : "Sign out all other sessions"}
                </button>
                {feedback === "sessions" && message && <p role="status">{message}</p>}
              </section>
              <section className="settings-card settings-danger">
                <h2>Request account deletion</h2>
                <p>
                  Your access will end and your data will be retained while your request is pending.
                  Shared workspace data will be preserved.
                </p>
                <button
                  type="button"
                  className="mf-secondary"
                  disabled={busy}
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
                    if (!busy) closeDialog();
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
                    <button className="mf-btn" disabled={!confirmed || busy}>
                      {busy ? "Requesting…" : "Confirm deletion"}
                    </button>{" "}
                    <button
                      type="button"
                      className="mf-secondary"
                      disabled={busy}
                      onClick={closeDialog}
                    >
                      Cancel
                    </button>
                  </form>
                </dialog>
              )}
            </div>
          </div>
        ) : null}
      </div>
    </main>
  );
}
