import { useEffect, useState, type FormEvent } from "react";
import { ArrowLeft, ArrowRight, LogIn, UserPlus } from "lucide-react";
import { Brand } from "../../../shared/Brand";
import { Link, useNavigate } from "react-router";
import { restoreTheme } from "../../../shared/theme/theme";
import { AuthRequestError, authRequest, submitAuth } from "../api/auth-api";

export type AuthMode = "login" | "register";
export function AuthPage({ mode }: { mode: AuthMode }) {
  const navigate = useNavigate();
  const [email, setEmail] = useState("");
  const [displayName, setDisplayName] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [opening, setOpening] = useState(false);
  const [message, setMessage] = useState<{ text: string; error: boolean } | null>(null);
  const [loading, setLoading] = useState(true);
  const [checkingSession, setCheckingSession] = useState(true);
  const [sessionError, setSessionError] = useState(false);
  const [sessionAttempt, setSessionAttempt] = useState(0);
  const signup = mode === "register";

  useEffect(() => {
    setShowPassword(false);
    setMessage((current) => (current?.error && !sessionError ? null : current));
  }, [mode, sessionError]);

  useEffect(() => {
    let mounted = true;
    setLoading(true);
    setCheckingSession(true);
    const controller = new AbortController();
    const timeout = window.setTimeout(() => {
      if (!mounted) return;
      mounted = false;
      controller.abort();
      setSessionError(true);
      setMessage({ text: "Could not check your session. Please try again.", error: true });
      setLoading(false);
      setCheckingSession(false);
    }, 15000);
    async function restore() {
      try {
        try {
          await authRequest("me", undefined, controller.signal);
        } catch (error) {
          if (!(error instanceof AuthRequestError) || error.status !== 401) throw error;
          await authRequest("refresh", {}, controller.signal);
          await authRequest("me", undefined, controller.signal);
        }
        if (mounted) {
          setOpening(true);
          navigate("/workspace", { replace: true });
          void restoreTheme(controller.signal);
        }
      } catch (error) {
        if (mounted && (!(error instanceof AuthRequestError) || error.status !== 401)) {
          setSessionError(true);
          setMessage({ text: "Could not check your session. Please try again.", error: true });
        }
      } finally {
        window.clearTimeout(timeout);
        if (mounted) {
          setLoading(false);
          setCheckingSession(false);
        }
      }
    }
    void restore();
    return () => {
      mounted = false;
      controller.abort();
      window.clearTimeout(timeout);
    };
  }, [sessionAttempt]);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (signup && !displayName.trim()) {
      setMessage({ text: "Enter your name.", error: true });
      return;
    }
    setMessage(null);
    setLoading(true);
    try {
      if (signup) {
        await submitAuth("register", { email, password, displayName: displayName.trim() });
        setShowPassword(false);
        navigate("/sign-in");
        setMessage({
          text: "If your account is ready, you can sign in with your password.",
          error: false,
        });
      } else {
        await submitAuth("login", { email, password });
        setOpening(true);
        void restoreTheme(new AbortController().signal);
        navigate("/workspace", { replace: true });
      }
      setPassword("");
    } catch (error) {
      setMessage({
        text: error instanceof Error ? error.message : "Please try again.",
        error: true,
      });
    } finally {
      setLoading(false);
    }
  }
  return (
    <main className="mf-app auth-page">
      <header className="mf-nav">
        <Brand />
        <Link className="settings-back" to="/">
          <ArrowLeft />
          Back home
        </Link>
      </header>
      {opening ? (
        <p className="mf-loading" role="status">
          Opening your workspace…
        </p>
      ) : (
        <section className="mf-form">
          <span className="mf-tile-icon">{signup ? <UserPlus /> : <LogIn />}</span>
          <h1>{signup ? "Create your account" : "Welcome back"}</h1>
          <p>
            {signup
              ? "Set up your MindFlow workspace in a few steps."
              : "Sign in to your MindFlow workspace."}
          </p>
          <form onSubmit={(event) => void submit(event)}>
            {signup && (
              <>
                <label htmlFor="display-name">Name</label>
                <div className="mf-input-wrap">
                  <svg className="mf-input-icon" viewBox="0 0 24 24" aria-hidden="true">
                    <circle cx="12" cy="8" r="3.5" />
                    <path d="M5 20a7 7 0 0 1 14 0" />
                  </svg>
                  <input
                    id="display-name"
                    required
                    maxLength={100}
                    autoComplete="name"
                    placeholder="e.g. Alex Morgan"
                    value={displayName}
                    onChange={(event) => setDisplayName(event.target.value)}
                  />
                </div>
              </>
            )}
            <label htmlFor="email">Email</label>
            <div className="mf-input-wrap">
              <svg className="mf-input-icon" viewBox="0 0 24 24" aria-hidden="true">
                <rect x="3" y="5" width="18" height="14" rx="2" />
                <path d="m4 7 8 6 8-6" />
              </svg>
              <input
                id="email"
                required
                type="email"
                placeholder="you@example.com"
                autoComplete="email"
                value={email}
                onChange={(event) => setEmail(event.target.value)}
              />
            </div>
            <label htmlFor="password">Password</label>
            <div className="mf-input-wrap">
              <svg className="mf-input-icon" viewBox="0 0 24 24" aria-hidden="true">
                <rect x="5" y="10" width="14" height="10" rx="2" />
                <path d="M8 10V7a4 4 0 0 1 8 0v3" />
              </svg>
              <input
                id="password"
                required
                type={showPassword ? "text" : "password"}
                placeholder={signup ? "Create a password" : "Enter your password"}
                aria-describedby={signup ? "password-hint" : undefined}
                minLength={signup ? 12 : undefined}
                autoComplete={signup ? "new-password" : "current-password"}
                value={password}
                onChange={(event) => setPassword(event.target.value)}
              />
              <button
                className="mf-password-toggle"
                type="button"
                aria-label={showPassword ? "Hide password" : "Show password"}
                title={showPassword ? "Hide password" : "Show password"}
                onClick={() => setShowPassword(!showPassword)}
              >
                <svg viewBox="0 0 24 24" aria-hidden="true">
                  <path d="M2 12s3.5-6 10-6 10 6 10 6-3.5 6-10 6S2 12 2 12Z" />
                  <circle cx="12" cy="12" r="2.5" />
                  {showPassword && <path d="M4 4l16 16" />}
                </svg>
              </button>
            </div>
            {signup && (
              <p className="mf-sub mf-password-hint" id="password-hint">
                At least 12 characters. Spaces are welcome.
              </p>
            )}
            <button disabled={loading} className="mf-btn mf-submit">
              {checkingSession
                ? "Checking session…"
                : loading
                  ? signup
                    ? "Creating account…"
                    : "Signing in…"
                  : signup
                    ? "Create account"
                    : "Sign in"}
              {!loading && <ArrowRight />}
            </button>
          </form>
          {message && (
            <p role={message.error ? "alert" : "status"} className="mf-message">
              {message.text}
            </p>
          )}
          <p className="mf-sub mf-center">
            {signup ? (
              <>
                Already have an account? <Link to="/sign-in">Sign in</Link>
              </>
            ) : (
              <>
                New to MindFlow? <Link to="/sign-up">Create account</Link>
              </>
            )}
          </p>

          {sessionError && (
            <button
              type="button"
              className="mf-secondary"
              onClick={() => {
                setSessionError(false);
                setMessage(null);
                setSessionAttempt((value) => value + 1);
              }}
            >
              Try again
            </button>
          )}
        </section>
      )}
    </main>
  );
}
