import { useEffect, useState, type FormEvent } from "react";
import { Link, useNavigate } from "react-router";
import { restoreTheme } from "../../lib/theme";

type User = { email: string };
export type AuthMode = "login" | "register";
class AuthRequestError extends Error {
  constructor(
    message: string,
    readonly status: number,
  ) {
    super(message);
  }
}

async function authRequest<T>(path: string, body?: unknown, signal?: AbortSignal): Promise<T> {
  let response: Response;
  try {
    response = await fetch(`/api/auth/${path}`, {
      method: body === undefined ? "GET" : "POST",
      credentials: "same-origin",
      signal,
      headers:
        body === undefined
          ? undefined
          : { "Content-Type": "application/json", "X-MindFlow-Request": "1" },
      body: body === undefined ? undefined : JSON.stringify(body),
    });
  } catch {
    throw new AuthRequestError("Could not connect. Check your connection and try again.", 0);
  }
  if (!response.ok) {
    if (response.status === 401 && path === "login")
      throw new AuthRequestError("Invalid email or password.", response.status);
    if (response.status === 400)
      throw new AuthRequestError(
        path === "register"
          ? "Check your name, email and password and try again."
          : "Check your email and password and try again.",
        response.status,
      );
    if (response.status === 429)
      throw new AuthRequestError("Too many attempts. Please wait and try again.", response.status);
    if (response.status === 403)
      throw new AuthRequestError(
        "The request was rejected. Refresh the page and try again.",
        response.status,
      );
    throw new AuthRequestError("The service is unavailable. Please try again.", response.status);
  }
  return response.json() as Promise<T>;
}
async function submitAuth<T>(path: string, body: unknown): Promise<T> {
  const controller = new AbortController();
  let timeout = 0;
  try {
    return await Promise.race([
      authRequest<T>(path, body, controller.signal),
      new Promise<never>((_resolve, reject) => {
        timeout = window.setTimeout(() => {
          reject(
            new Error("We couldn't confirm the request. Check your connection, then try again."),
          );
          controller.abort();
        }, 15000);
      }),
    ]);
  } finally {
    window.clearTimeout(timeout);
  }
}

export function AuthPage({ mode }: { mode: AuthMode }) {
  const navigate = useNavigate();
  const [email, setEmail] = useState("");
  const [displayName, setDisplayName] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [user, setUser] = useState<User | null>(null);
  const [message, setMessage] = useState<{ text: string; error: boolean } | null>(null);
  const [loading, setLoading] = useState(true);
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
    const controller = new AbortController();
    const timeout = window.setTimeout(() => {
      if (!mounted) return;
      mounted = false;
      controller.abort();
      setSessionError(true);
      setMessage({ text: "Could not check your session. Please try again.", error: true });
      setLoading(false);
    }, 15000);
    async function restore() {
      try {
        let current: User;
        try {
          current = await authRequest<User>("me", undefined, controller.signal);
        } catch (error) {
          if (!(error instanceof AuthRequestError) || error.status !== 401) throw error;
          await authRequest("refresh", {}, controller.signal);
          current = await authRequest<User>("me", undefined, controller.signal);
        }
        if (mounted) {
          setUser(current);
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
        if (mounted) setLoading(false);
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
        setMessage({ text: "If registration is available, you can sign in.", error: false });
      } else {
        setUser(await submitAuth<User>("login", { email, password }));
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
  async function logout() {
    setLoading(true);
    setMessage(null);
    try {
      await authRequest("logout", {});
      setUser(null);
      navigate("/sign-in");
    } catch {
      setMessage({ text: "Could not sign out. Please try again.", error: true });
    } finally {
      setLoading(false);
    }
  }

  return (
    <main className="mf-app">
      <header className="mf-nav">
        <Link className="mf-logo" to="/">
          <span className="mf-mark">✦</span>MindFlow
        </Link>
        <nav className="mf-nav-links">
          <Link to="/sign-in">Sign in</Link>
          <Link className="mf-btn" to="/sign-up">
            Get started
          </Link>
        </nav>
      </header>
      {user ? (
        <section className="mf-member">
          <span className="mf-eyebrow">Your account</span>
          <h1>Welcome to MindFlow</h1>
          <p>Signed in as {user.email}</p>
          <p>
            <Link to="/settings">Account settings</Link>
          </p>
          <button className="mf-btn" disabled={loading} onClick={() => void logout()}>
            Sign out
          </button>
          {message && <p role={message.error ? "alert" : "status"}>{message.text}</p>}
        </section>
      ) : (
        <div className="mf-auth-split">
          <aside className="mf-auth-story">
            <span className="mf-story-tag">✦ MINDFLOW</span>
            <div>
              <h2>Make room for clearer thinking.</h2>
              <p>One calm place for the ideas and information that move your work forward.</p>
            </div>
            <span className="mf-story-tag">YOUR IDEAS. IN FLOW.</span>
          </aside>
          <section className="mf-form">
            <span className="mf-eyebrow">{signup ? "Start here" : "Welcome back"}</span>
            <h1>{signup ? "Create your account" : "Welcome back"}</h1>
            <p>{signup ? "Bring your ideas into focus." : "Continue where you left off."}</p>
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
                  placeholder={signup ? "At least 12 characters" : "Enter your password"}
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
              <p className="mf-sub mf-password-hint" aria-hidden={!signup}>
                {signup ? "At least 12 characters. Spaces are welcome." : "\u00a0"}
              </p>
              <button disabled={loading || sessionError} className="mf-btn mf-submit">
                {signup ? "Create account" : "Sign in"}
              </button>
            </form>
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
            {message && (
              <p
                role={message.error ? "alert" : "status"}
                className={`mf-message${message.error ? " mf-message-error" : ""}`}
              >
                {message.text}
              </p>
            )}
            {sessionError && (
              <button
                type="button"
                className="mf-btn"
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
        </div>
      )}
    </main>
  );
}
