import { Link } from "react-router";
export function HomePage() {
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
      <section className="mf-hero">
        <div>
          <span className="mf-eyebrow">A clearer way to work</span>
          <h1>Make space for your best ideas.</h1>
          <p>MindFlow is a home for clearer thinking and the ideas that move your work forward.</p>
          <div className="mf-actions">
            <Link className="mf-btn" to="/sign-up">
              Create an account
            </Link>
            <Link to="/sign-in">Already have an account? Sign in →</Link>
          </div>
        </div>
        <div className="mf-preview">
          <span className="mf-eyebrow">Your space</span>
          <div className="mf-tile">
            <strong>Ideas, in one place</strong>
            <br />
            Keep your thinking organized.
          </div>
          <div className="mf-tile">
            <strong>Find what matters</strong>
            <br />
            Make sense of your information.
          </div>
          <div className="mf-tile">
            <strong>Keep moving</strong>
            <br />
            Turn scattered thoughts into action.
          </div>
        </div>
      </section>
    </main>
  );
}
