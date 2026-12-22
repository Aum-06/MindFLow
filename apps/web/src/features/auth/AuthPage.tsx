import { useEffect, useState, type FormEvent } from "react";
import { Link, useNavigate } from "react-router";
import { restoreTheme } from "../../lib/theme";

type User = { email: string };
export type AuthMode = "login" | "register";

async function authRequest<T>(path: string, body?: unknown): Promise<T> {
  const response = await fetch(`/api/auth/${path}`, {
    method: body === undefined ? "GET" : "POST",
    credentials: "same-origin",
    headers:
      body === undefined
        ? undefined
        : { "Content-Type": "application/json", "X-MindFlow-Request": "1" },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  if (!response.ok) throw new Error("Request failed. Please check your details and try again.");
  return response.json() as Promise<T>;
}

export function AuthPage({ mode }: { mode: AuthMode }) {
  const navigate = useNavigate();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [user, setUser] = useState<User | null>(null);
  const [message, setMessage] = useState("");
  const [loading, setLoading] = useState(true);
  const signup = mode === "register";

  useEffect(() => {
    setShowPassword(false);
  }, [mode]);

  useEffect(() => {
    let mounted = true;
    const controller = new AbortController();
    async function restore() {
      try {
        let current: User;
        try {
          current = await authRequest<User>("me");
        } catch {
          await authRequest("refresh", {});
          current = await authRequest<User>("me");
        }
        if (mounted) {
          setUser(current);
          navigate("/workspace", { replace: true });
          void restoreTheme(controller.signal);
        }
      } catch {
        /* No active session. */
      } finally {
        if (mounted) setLoading(false);
      }
    }
    void restore();
    return () => {
      mounted = false;
      controller.abort();
    };
  }, []);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setMessage("");
    setLoading(true);
    try {
      if (signup) {
        await authRequest("register", { email, password });
        setShowPassword(false);
        navigate("/sign-in");
        setMessage("If registration is available, you can sign in.");
      } else {
        setUser(await authRequest<User>("login", { email, password }));
        await restoreTheme(new AbortController().signal);
        navigate("/workspace", { replace: true });
      }
      setPassword("");
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Please try again.");
    } finally {
      setLoading(false);
    }
  }
  async function logout() {
    setLoading(true);
    setMessage("");
    try {
      await authRequest("logout", {});
      setUser(null);
      navigate("/sign-in");
    } catch {
      setMessage("Could not sign out. Please try again.");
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
          {message && <p role="status">{message}</p>}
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
            <h1>{signup ? "Create your account" : "Sign in to MindFlow"}</h1>
            <p>{signup ? "Bring your ideas into focus." : "Continue where you left off."}</p>
            <form onSubmit={(event) => void submit(event)}>
              <label htmlFor="email">Email</label>
              <input
                id="email"
                required
                type="email"
                placeholder="you@example.com"
                autoComplete="email"
                value={email}
                onChange={(event) => setEmail(event.target.value)}
              />
              <label htmlFor="password">Password</label>
              <input
                id="password"
                required
                type={showPassword ? "text" : "password"}
                placeholder="Enter your password"
                minLength={signup ? 12 : undefined}
                autoComplete={signup ? "new-password" : "current-password"}
                value={password}
                onChange={(event) => setPassword(event.target.value)}
              />
              <button
                className="mf-text-button"
                type="button"
                onClick={() => setShowPassword(!showPassword)}
              >
                {showPassword ? "Hide password" : "Show password"}
              </button>
              {signup && <p className="mf-sub">At least 12 characters. Spaces are welcome.</p>}
              <button disabled={loading} className="mf-btn mf-submit">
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
              <p role="status" className="mf-message">
                {message}
              </p>
            )}
          </section>
        </div>
      )}
    </main>
  );
}
