# S5 — OAuth Sign-in (Google + GitHub)

**PRD:** PRD-01 · **Requirements:** AUTH-023, AUTH-024 · **Depends on:** S2 (sessions), S3 (linking semantics) · **Branch:** `feature/auth-s5-oauth-signin` · **Status:** Stub

> **Stub — expand to a full spec before building** (`WORKFLOW.md` §5.3). Decisions below are already made
> and must not be re-litigated.

## Goal

Consumer sign-in with **Google (OIDC)** and **GitHub (OAuth 2.0)**, plus **link-by-verified-email**.
First-time provider sign-in → **Active** account from the provider's verified email, no local password.
Login + linking only — no provider token storage, no unlink UI.

## Decisions already made (keep)

- **Google** via `openid-client` (discovery + auth-code + PKCE + state). **GitHub** is plain OAuth2 (no
  discovery, no `id_token`) — thin manual flow. Both behind **one provider adapter** so the service layer
  never branches on provider.
- **Callback safety:** random single-use `state` (CSRF) + PKCE `code_verifier`, stored **server-side**,
  consumed on callback; no tokens in the redirect URL to the SPA.
- **Scopes:** Google `openid email profile`; GitHub `read:user user:email`.
- **GitHub email:** call `/user/emails`, prefer **primary + verified**; if none verified, **do not create
  an account** — surface a clear message.
- **Linking (AUTH-024):** auto-link a provider identity to an existing account **only** when that account's
  email is verified (or verification is globally disabled); otherwise refuse auto-link (prevents
  pre-registration takeover) and require a deliberate logged-in link.
- New provider sign-up: `emailVerifiedAt = now`, `status = active`, `passwordHash = null`.
- Do **not** persist provider access/refresh tokens.
- Config vars: `GOOGLE_CLIENT_ID/SECRET`, `GITHUB_CLIENT_ID/SECRET`, `AUTH_OAUTH_CALLBACK_BASE_URL`
  (optional groups — if unset, routes return 404/501 rather than crashing).

## Done when (expand into tests)

- Google and GitHub sign-in both reach an authenticated state; first-time sign-up lands Active.
- State/PKCE mismatch is rejected; GitHub with no verified email does not silently create an account.
- Linking happens only for a verified existing account. No provider tokens persisted.
- Gate: `lint + format:check + typecheck + test + build`.
