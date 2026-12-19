# PRD-01 — Authentication and User Management

Draft for review · [Decision register](../../planning/ASSUMPTIONS_AND_OPEN_QUESTIONS.md) · Q21, Q15

## First release

Registration (email/password + Google/GitHub), login, logout, session handling with access/refresh
rotation, email verification machinery (env-toggleable), password reset, password change, profile
view/update, account settings (display name, password), deletion request, and the auth-side onboarding
handoff (AUTH-001…010, AUTH-012…027). Authentication is application-owned (AUTH-020).

Not in the first release: profile image (AUTH-011), email change, device/session-management UI, MFA,
passkeys, and magic-link sign-in.

**Launch limitation.** Email **verification** does not gate login while `AUTH_REQUIRE_EMAIL_VERIFICATION`
is false (the default, until a sending domain is verified in Resend). **Password reset has no off-switch**
and therefore does not work for real users until a sending domain exists — it is testable locally via the
dev log transport only. Treat both as pending the sending-domain prerequisite, not as shipped guarantees.

## Requirements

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

## Rules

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
  which is only returned after a correct password (AUTH-003).

## Acceptance cases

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

## Security and privacy

- All protected operations require authentication and server-side authorization (AUTH-019).
- Credentials and tokens must never appear in logs (PRD-11). Passwords are stored only as
  a salted, memory-hard hash. Provider sign-in tokens are not retained beyond establishing identity.
- Refresh credentials are rotated on use; a rotated credential reused **after a short grace window** is
  treated as theft and revokes the session family. Within the grace window a rotated credential is
  accepted, so ordinary concurrent refreshes (two tabs) do not log the user out (AUTH-022; ADR-003).
- Account deletion respects retention and does not cascade into shared workspace data (AUTH-014).
- Audit events for account lifecycle actions (PRD-11).
