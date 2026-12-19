# PRD-01 — Authentication and User Management

**Document Type:** Product Requirements Document
**Module:** 1 — Authentication and User Management
**Prefix:** `AUTH`
**Status:** Draft for Review
**Source of Truth:** [`../product/MINDFLOW_PRODUCT_KNOWLEDGE.md`](../product/MINDFLOW_PRODUCT_KNOWLEDGE.md) §4
**Related:** [PRD-02](./PRD-02-WORKSPACES-AND-COLLABORATION.md), [PRD-10](./PRD-10-INTEGRATIONS.md), [PRD-11](./PRD-11-ADMINISTRATION-SECURITY-AND-GOVERNANCE.md)
**Implementation slices:** [`prd-01-slices/`](./prd-01-slices/README.md) (S1–S7, one branch each)

---

## 1. Overview

Authentication and User Management establishes **who a user is**. It manages user accounts, authentication
sessions, profile information, and account lifecycle. It does **not** decide what a user may access —
that is workspace authorization (PRD-02) enforced with security controls (PRD-11).

## 2. Problem statement

Users need a secure, low-friction way to create an account, authenticate, manage their profile, and reach
the workspaces they belong to — while the platform keeps identity and authorization strictly separate so
that authentication never implicitly grants access to workspace resources.

## 3. Goals

- Let users register, authenticate, and log out securely.
- Let users view and update their profile and account settings.
- Provide a guided onboarding into the first workspace and first document.
- Guarantee that authentication is decoupled from workspace authorization.

## 4. Non-goals

- Defining workspace roles or resource permissions (PRD-02).
- Implementing resource-level access policy (PRD-11).
- Enterprise SSO, SCIM, arbitrary external identity providers, or complex compliance certification
  (out of scope for the initial product). Consumer social sign-in (Google, GitHub) **is** in scope —
  see AUTH-023.

## 5. Target users and personas

All personas. Primarily the new user in the first-time journey and the individual knowledge worker. See
[`../product/PRODUCT.md`](../product/PRODUCT.md) §4.

## 6. User stories

- As a new user, I can create an account so I can use MindFlow.
- As a returning user, I can log in and stay securely signed in.
- As a user, I can update my display name and preferences.
- As a user, I can request deletion of my account without destroying shared workspace data.
- As a new user, I am guided to create/join a workspace, upload a document, and discover the assistant.

## 7. Functional requirements

| ID | Requirement | Class |
|---|---|---|
| AUTH-001 | Users can register an account with email and password, or by signing in with Google or GitHub (AUTH-023). | Confirmed |
| AUTH-002 | Account information is validated (format, uniqueness of identity: email unique case-insensitively, provider identity unique per provider). | Confirmed |
| AUTH-003 | Email verification is supported for accounts registered with email and password. Whether verification gates login is controlled by a documented configuration setting: off by default, on in production once a verified sending domain exists. When on, a user must verify before first login and can request the verification link again. | Confirmed |
| AUTH-004 | Successful registration creates the corresponding MindFlow user profile. | Confirmed |
| AUTH-005 | Users can log in and receive a secure authenticated session. | Confirmed |
| AUTH-006 | Expired or invalid sessions are handled by requiring re-authentication. | Confirmed |
| AUTH-007 | Users can log out, invalidating their session. | Confirmed |
| AUTH-008 | Users can view their profile. | Confirmed |
| AUTH-009 | Users can update their display name. | Confirmed |
| AUTH-010 | Users can update profile information and preferences (excluding email address, which is deferred). | Confirmed |
| AUTH-011 | Users can change their profile image. Deferred: not in the first release. | Future |
| AUTH-012 | Users can manage account settings: change display name and change password. Email change is deferred. | Confirmed |
| AUTH-013 | Users can request account deletion. | Confirmed |
| AUTH-014 | Account deletion does not delete shared workspace information. | Confirmed |
| AUTH-015 | A new user is guided through onboarding: create/join workspace → understand Hub → upload first document → discover assistant → understand capabilities. **Spans modules:** PRD-01 owns only the auth-side handoff (authenticated user → workspace selection); the workspace step is PRD-02 and upload/assistant discovery are PRD-03/06. Never reported as a PRD-01 gap. | Confirmed |
| AUTH-016 | A user identity is unique across the platform. | Confirmed |
| AUTH-017 | A user may belong to multiple workspaces. | Confirmed |
| AUTH-018 | Authentication never, by itself, grants access to workspace resources. | Confirmed |
| AUTH-019 | All protected operations enforce authorization on the server. | Confirmed |
| AUTH-020 | Authentication is application-owned (self-managed credentials and sessions) for the initial release, superseding the managed-provider baseline. Authorization remains application-owned. | Decided (Q21) |
| AUTH-021 | A user can reset a forgotten password through an emailed reset link. A successful reset revokes all active sessions. Reset links are single-use and expire. | Confirmed |
| AUTH-022 | A session uses a short-lived access credential plus a longer-lived refresh credential: the refresh credential is rotated on every renewal, and reuse of an already-rotated refresh credential revokes the whole session family. Logout invalidates the current session; a password reset invalidates all of a user's sessions. | Confirmed |
| AUTH-023 | A user can sign in with Google or GitHub (consumer OAuth). Sign-in callbacks are protected against forgery and replay; a new user signing in this way starts in the Active state from the provider's verified email, without a local password. | Confirmed |
| AUTH-024 | A provider identity is linked to an existing account **only when that account proves inbox control** — its email is verified, or the account is OAuth-only (created from a verified provider assertion). A password account whose email is unverified is **never** auto-linked; the user must sign in and link deliberately. | Confirmed |
| AUTH-025 | Email delivery behavior is configurable: a development/test mode that surfaces verification and reset links for testing without a real sending domain, and a production mode that sends real email. The development mode must be refused in production. | Confirmed |
| AUTH-026 | A user account can be Suspended: a defined administrative/security state in which the user cannot sign in. | Confirmed |
| AUTH-027 | An authenticated user can change their password after re-authenticating; changing the password revokes other active sessions. | Confirmed |

## 8. Business rules

- Identity is unique; duplicate identities are rejected (AUTH-016). Email uniqueness is case-insensitive.
- One user may belong to many workspaces (AUTH-017).
- Deleting a user must **not** delete shared workspace resources (AUTH-014); workspace-owned data has its
  own lifecycle (PRD-02, PRD-03).
- Being authenticated is necessary but **not sufficient** to access a resource (AUTH-018).
- Authorization is always evaluated server-side (AUTH-019).
- A provider identity is linked to an existing account only when that account proves inbox control — a
  verified email, or an OAuth-only account (AUTH-024). A password account with an unverified email is
  never auto-linked, even when the verification gate is off; this prevents account takeover via email
  pre-registration.
- Logout invalidates only the current session; a password reset invalidates all of the user's sessions
  (AUTH-021, AUTH-022).
- Authentication responses do not reveal whether an account exists, except the "unverified" outcome,
  which is only returned after a correct password (AUTH-003, §12).

## 9. User journeys and workflows

**Registration → first use:** register (email + password, or Google/GitHub) → verify (only when the
verification gate is on; provider sign-ups are already verified) → profile created → onboarding →
create/join workspace → upload first document → open assistant.
**Login → session:** login → session established → access workspace (authorization evaluated separately).
An expired access credential is silently renewed from the refresh credential; a revoked or reused
refresh credential ends the session and requires re-authentication.
**Password reset:** request reset → reset link (single-use, expiring) → set new password → all sessions
revoked → re-authenticate.
**Account lifecycle:** request deletion → safeguards evaluated (workspace ownership transfer where
required) → account set to deletion-requested, sessions revoked, login blocked → processed to deleted
or reverted → shared data preserved.

## 10. Permissions and authorization expectations

- A user can read and modify **only their own** profile and account settings.
- A user cannot read or modify another user's profile.
- Account deletion follows lifecycle safeguards defined with PRD-02 (ownership transfer) and PRD-11 (retention).
- Authorization is evaluated on the server for every protected operation.

## 11. States and lifecycle behavior

| State | Meaning | Transitions |
|---|---|---|
| Unregistered | No account | → Registered on signup |
| Registered / unverified | Account exists with email + password, verification pending (only when the verification gate is on) | → Active on verification |
| Active | Normal authenticated state | → Suspended / Deletion-requested |
| Suspended | Administrative/security hold; the user cannot sign in | → Active on reinstatement, or → Deactivation |
| Deletion-requested | User requested deletion; sessions revoked; login blocked; lifecycle processing pending | → Deleted or Reverted |
| Deleted | Identity removed; shared data preserved | terminal |

Invitation acceptance (member joining via PRD-02) transitions a user into workspace membership, not into
a new identity. Sign-ups via Google/GitHub and email+password sign-ups where the verification gate is off
enter **Active** directly; the Registered/unverified state applies only to email+password accounts while
verification is required.

## 12. Error and edge-case handling

- Invalid/expired session → redirect to authenticate; no data leak.
- Duplicate identity at signup → clear message; no partial account.
- Login with an unverified account (while the gate is on), after a correct password → a distinct
  "email not verified" outcome with a resend option, rather than a generic failure.
- Reused rotated refresh credential → the session family is revoked and re-authentication is required.
- Deletion requested while the user solely owns a workspace → require ownership transfer first (PRD-02).
- Onboarding interrupted → resumable; no broken state.
- Identity provider unavailable (OAuth) or email delivery unavailable → user cannot complete that step;
  surface a clear, non-sensitive error. Existing credential-based sign-in is unaffected by an OAuth
  outage.

## 13. Dependencies on other modules

| Depends on | Why |
|---|---|
| PRD-02 Workspaces | User needs a workspace to operate in; ownership transfer affects deletion. |
| PRD-11 Security & Governance | Server-side authorization, audit events, retention/deletion policy. |
| PRD-12 Notifications | Verification/reset/account emails (delivery is implementation-owned per AUTH-025). |
| PRD-10 Integrations | Consumer OAuth providers (Google, GitHub) are external integrations the auth module consumes. |

## 14. Functional acceptance criteria

- A new user can register, authenticate, and reach the workspace selection screen.
- An authenticated user can update display name and preferences and see the change persisted.
- An expired session forces re-authentication without exposing prior content.
- Requesting deletion preserves shared workspace data while handling the identity safely.
- A user with two workspaces can switch between them after authenticating.
- No workspace resource is reachable by an authenticated user who is not a member of that workspace.
- A forgotten password can be reset through an emailed link; after reset, all prior sessions are invalid.
- Reusing a rotated refresh credential revokes the session family and requires re-authentication.
- A user can sign in with Google and with GitHub; a first-time provider sign-up produces an Active account.
- A provider sign-in links to an existing account only when that account proves inbox control (verified
  email, or an OAuth-only account); an unverified password account not auto-linked even with the gate off.
- With the verification gate on, an unverified login is rejected with a distinct, actionable outcome and
  a resend option.
- With the verification gate off, registration yields an immediately usable Active account without email
  delivery being required.

## 15. Non-functional requirements

- Authentication endpoints are rate-limited (exact thresholds set in engineering docs), applied
  per-endpoint for sensitive flows (login, registration, password reset, verification resend).
- Sessions are securely stored and transported; tokens are never exposed in URLs or logs.
  *Documented exception:* the development/test email mode (AUTH-025) may surface a verification or reset
  link through server logs so flows are testable without a sending domain; this mode is refused in
  production and never applies to production tokens.
- Identity uniqueness is enforced by a durable constraint, not only by application checks.
- Onboarding has clear loading/empty/error states and is keyboard-navigable (PRD-11 §accessibility).
- Authentication responses are uniform in timing and message where they could disclose account
  existence (see §8, §12).

## 16. Analytics and observability requirements

- Product events: `user_signed_up`, `user_logged_in`, `onboarding_step_completed`,
  `account_deletion_requested`, `password_reset_requested`, `password_reset_completed`, `oauth_sign_in`,
  `identity_linked`.
- Do not capture credentials, tokens, or sensitive personal data in analytics or logs (PRD-11).
- Authentication failures are observable for security monitoring without logging secrets.

## 17. Security and privacy considerations

- All protected operations require authentication and server-side authorization (AUTH-019).
- Credentials and tokens remain server-side and are never logged (PRD-11). Passwords are stored only as
  a salted, memory-hard hash. Provider sign-in tokens are not retained beyond establishing identity.
- Refresh credentials are rotated on use; a rotated credential reused **after a short grace window** is
  treated as theft and revokes the session family. Within the grace window a rotated credential is
  accepted, so ordinary concurrent refreshes (two tabs) do not log the user out (AUTH-022; ADR-019).
- Account deletion respects retention and does not cascade into shared workspace data (AUTH-014).
- Audit events for account lifecycle actions (PRD-11).

## 18. MVP scope

Registration (email/password + Google/GitHub), login, logout, session handling with access/refresh
rotation, email verification machinery (env-toggleable), password reset, password change, profile
view/update, account settings (display name, password), deletion request, and the auth-side onboarding
handoff (AUTH-001…010, AUTH-012…027). Authentication is application-owned (AUTH-020).

Not in the first release: profile image (AUTH-011), email change, device/session-management UI, MFA,
passkeys, and magic-link sign-in (see §19).

**Launch limitation.** Email **verification** does not gate login while `AUTH_REQUIRE_EMAIL_VERIFICATION`
is false (the default, until a sending domain is verified in Resend). **Password reset has no off-switch**
and therefore does not work for real users until a sending domain exists — it is testable locally via the
dev log transport only. Treat both as pending the sending-domain prerequisite, not as shipped guarantees.

## 19. Future enhancements

- Enterprise SSO / SCIM / arbitrary external identity providers (out of scope initially).
- Additional consumer OAuth providers beyond Google and GitHub.
- Session management UI (device list, revoke sessions).
- Email change with re-verification of the new address.
- Profile image upload.
- Multi-factor authentication (TOTP or WebAuthn) and account recovery codes.
- Passkeys (WebAuthn) and passwordless magic-link / email-OTP sign-in.
- Provider account unlinking and provider-management UI.

## 20. Open questions and assumptions

| ID | Question | Decision | Approval |
|---|---|---|---|
| Q21 | Which authentication method(s) for the initial release? | **Decided (2026-12-06):** application-owned auth (self-managed credentials/sessions), superseding the managed-provider baseline. Recorded in `ADR-010`. **Extended (2026-12-09):** credentials are email + password with Google and GitHub consumer sign-in (AUTH-023/024). | Done |
| Q15 | Retention/deletion policy for deactivated accounts? | **Defaulted for the first slice (2026-12-09):** identity is soft-deleted (set to deletion-requested, sessions revoked, login blocked) and hard-deleted on request; shared workspace data is never cascaded. **Revisit trigger sharpened:** first real user or first production deploy (not "Phase 9"). | Default recorded |

**Assumption superseded:** the earlier assumption that "the chosen auth method supplies session
management and email verification" no longer applies — with application-owned auth the platform
implements sessions, verification, and reset itself (covered by `ADR-010` and the session/token ADR).

**Amendments (2026-12-13, spec debt review):** four corrections made after reviewing the interaction
between slices — (1) refresh-credential rotation now defines a **concurrency grace window** so two tabs do
not trigger a false reuse-detection logout (AUTH-022, §17); (2) **OAuth auto-link** no longer consults the
global verification gate — it links only when the existing account proves inbox control (AUTH-024, §8);
(3) the **same-site production-domain constraint** for the refresh cookie is recorded as a build-time
requirement (S2 slice); (4) **password reset is unusable until a sending domain exists** — noted as a
launch limitation. Details in `docs/prds/prd-01-slices/` (S1/S2/S5).

---

**Amendments (2026-12-19, from-scratch decision review).** PRD-01 was re-grilled decision by decision with
the product owner. The pass **confirms** the 2026-12-09/13 design and records several defaults explicitly:

- Auth remains **application-owned** (AUTH-020). Sign-in is **email + password with Google and GitHub from
  the first release** (AUTH-023).
- Sessions remain **short-lived access credential + rotating refresh credential** with a **15 s grace
  window** and reuse detection (AUTH-022). The access token is held in memory; the refresh credential is an
  HttpOnly cookie scoped to the auth routes; session state lives in **Postgres**.
- Passwords remain **argon2id** (memory cost **64 MiB**, bounded by the login rate limit); minimum password
  length is **12**.
- The OAuth link rule remains **prove-inbox-control** (AUTH-024): link only to an account with a verified
  email or an OAuth-only account; never auto-link an unverified password account.
- Email verification machinery (AUTH-003/025) and password reset (AUTH-021) are **built in the first
  release**. Verification is gated behind `AUTH_REQUIRE_EMAIL_VERIFICATION` (default off); reset is testable
  via the development `log` transport. The documented launch limitation stands (pre-domain, neither works for
  real users).
- Lifecycle: the **deletion request** is in scope (AUTH-013/014); **Suspended** (AUTH-026) is modeled in the
  schema but its admin surface is deferred.
- Onboarding: PRD-01 owns only the **auth-side handoff** (AUTH-015).
- **Build order (core-first):** data layer → credentials/sessions → account/profile → onboarding/UI, then
  email flows and OAuth. The auth **UI is prototyped and reviewed before implementation.**
- **Database:** development and production use **Neon branches** (a dev branch for local development, a
  separate production branch). The local `docker-compose` Postgres service remains an offline alternative.
