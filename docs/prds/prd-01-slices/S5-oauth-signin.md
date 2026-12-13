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
- **Linking (AUTH-024) — corrected rule.** Auto-link is allowed **only when the existing MindFlow account
  proves inbox control**, i.e. `emailVerifiedAt != null` **or** the account is OAuth-only
  (`passwordHash == null`, itself created from a verified provider assertion). If the account has a
  password and no verified email, **refuse auto-link** and require the user to sign in and link
  deliberately.
  > **Supersedes the earlier rule.** The previous wording allowed auto-link "or verification is globally
  > disabled" — which is exploitable in the **default** config, where verification is off: an attacker
  > pre-registers the victim's email with a password, then signs in with the victim's Google account and is
  > auto-linked. The corrected rule does **not** consult the global gate; it inspects the *account's own*
  > provenance, so the takeover is blocked even when the gate is off. Verified during the 2026-12 debt
  > review (see History).
- New provider sign-up: `emailVerifiedAt = now`, `status = active`, `passwordHash = null`.
- **Refused-link UX:** when auto-link is refused, do not reveal whether an account exists for that email —
  respond with a uniform "sign in with your password to continue, then link from settings" message. If the
  user can complete a password login, the deliberate link path then applies.
- Do **not** persist provider access/refresh tokens.
- Config vars: `GOOGLE_CLIENT_ID/SECRET`, `GITHUB_CLIENT_ID/SECRET`, `AUTH_OAUTH_CALLBACK_BASE_URL`
  (optional groups — if unset, routes return 404/501 rather than crashing).

## Done when (expand into tests)

- Google and GitHub sign-in both reach an authenticated state; first-time sign-up lands Active.
- State/PKCE mismatch is rejected; GitHub with no verified email does not silently create an account.
- **Linking matrix (all four cases tested):** existing provider identity → same user; matching **verified**
  email → linked; matching **OAuth-only** account (no password) → linked; matching **password account with
  unverified email, gate off** → **refused** (no takeover). No provider tokens persisted.
- Gate: `lint + format:check + typecheck + test + build`.
