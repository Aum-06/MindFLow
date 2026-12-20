# PRD-01 — Authentication and User Management

Approved 2026-12-19 · [Decision register](../../../planning/ASSUMPTIONS_AND_OPEN_QUESTIONS.md) · Q21, Q15

## First release

Registration (email/password + Google/GitHub), login, logout, session handling with access/refresh
rotation, email verification machinery (env-toggleable), password reset, password change, profile
view/update, account settings (display name, password), deletion request, and the auth-side onboarding
handoff (AUTH-001…010, AUTH-012…027). Authentication is application-owned (AUTH-020).

Not in the first release: profile image (AUTH-011), email change, device lists, individual remote session revocation, MFA,
passkeys, and magic-link sign-in.

**Demo limitation.** Email verification does not gate login while `AUTH_REQUIRE_EMAIL_VERIFICATION`
is false. Keep email ownership unverified until proven. Test verification and password reset using a
private local test inbox (such as Mailpit), or Resend delivery to the registered Resend account's
own address. General recipient delivery requires a verified sending domain. Enable mandatory
verification and unrestricted recipient delivery once that prerequisite is met.

## Requirements

| ID | Requirement | Class |
|---|---|---|
| AUTH-001 | The first release supports registration and sign-in with email and password, Google or GitHub (AUTH-023). | Decided (Q21) |
| AUTH-002 | Account information is validated (format, uniqueness of identity: email unique case-insensitively, provider identity unique per provider). | Confirmed |
| AUTH-003 | Email verification is supported for accounts registered with email and password. Whether verification gates login is controlled by a documented configuration setting: off by default, on in production once a verified sending domain exists. When on, a user must verify before first login and can request the verification link again. | Confirmed |
| AUTH-004 | Successful registration creates the corresponding MindFlow user profile. | Confirmed |
| AUTH-005 | A user can have up to five active sessions across all sign-in methods. A sixth successful login immediately revokes the oldest active session by original sign-in time. | Decided (Q21) |
| AUTH-006 | Each session expires after seven days without user activity or 30 days after sign-in, whichever comes first. Expired or invalid sessions require re-authentication. | Decided (Q21) |
| AUTH-007 | Logout immediately revokes the current session's access and refresh credentials. Other sessions remain active. | Decided (Q21) |
| AUTH-008 | Users can view their display name, email, email verification status and profile preferences. | Decided (Q21) |
| AUTH-009 | Users can update their display name. | Confirmed |
| AUTH-010 | Users can update their display name, theme (light, dark or system) and timezone. Email and verification status are read-only in profile settings. Language and notification preferences are deferred. | Decided (Q21) |
| AUTH-011 | Users can change their profile image. Deferred: not in the first release. | Future |
| AUTH-012 | In account settings, users can change their display name or password and select “Sign out all other sessions” while keeping their current session active. Email change is deferred. | Decided (Q21) |
| AUTH-013 | Users can request account deletion after re-authentication and explicit confirmation. The demo disables access and retains data pending deletion. | Decided (Q15) |
| AUTH-014 | Account deletion does not delete shared workspace information. | Confirmed |
| AUTH-015 | A new user is guided through onboarding: create/join workspace → understand Hub → upload first document → discover assistant → understand capabilities. **Spans modules:** PRD-01 owns only the auth-side handoff (authenticated user → workspace selection); the workspace step is PRD-02 and upload/assistant discovery are PRD-03/06. Never reported as a PRD-01 gap. | Confirmed |
| AUTH-016 | A user identity is unique across the platform. | Confirmed |
| AUTH-017 | A user may belong to multiple workspaces. | Confirmed |
| AUTH-018 | Authentication never, by itself, grants access to workspace resources. | Confirmed |
| AUTH-019 | All protected operations enforce authorization on the server. | Confirmed |
| AUTH-020 | MindFlow implements credential, session and recovery workflows using established libraries for password hashing, secure randomness, token signing and verification, and OAuth. Workspace authorization remains a separate server responsibility. | Decided (Q21) |
| AUTH-021 | A user can reset a forgotten password through an emailed reset link. A successful reset revokes all active sessions. Reset links are single-use and expire. | Confirmed |
| AUTH-022 | Hybrid sessions use a 15-minute access JWT and a longer-lived opaque refresh token. PostgreSQL stores session state and refresh token hashes. Each successful new renewal rotates the refresh token. Eligible duplicates recover the current credential without rotating or extending grace; service and rate-limit failures do not consume credentials. Recognized reuse after its original grace revokes the session family. Logout revokes the current session and password reset revokes all sessions. | Decided (Q21) |
| AUTH-023 | A user can sign in with Google or GitHub (consumer OAuth). Sign-in callbacks are protected against forgery and replay; a new user signing in this way starts in the Active state from the provider's verified email, without a local password. | Confirmed |
| AUTH-024 | Automatically link a new provider identity only when its trusted verified email matches the existing account's verified email. Otherwise require deliberate linking after re-authentication to the existing account and successful provider authentication. Unverified password accounts are never auto-linked. | Decided (Q21) |
| AUTH-025 | A shared email service supports a private local test inbox and Resend delivery. Without a domain, Resend testing is limited to the account's own address. Production rejects local test transports. | Decided (Q21) |
| AUTH-026 | An authorized operator can suspend and restore an account through a secure internal administrative command. Suspension immediately revokes all sessions and blocks sign-in. Restoration requires a fresh sign-in. Both operations are audited. The administrative dashboard belongs to PRD-11. | Decided (Q21) |
| AUTH-027 | After re-authentication, a successful password change keeps the initiating session signed in with fresh credentials and revokes all other sessions. OAuth-only users with verified email can establish their first password after fresh authentication with an already linked provider, with the same password validation and session revocation behavior. | Decided (Q21) |

## Rules

- For registration, reset and password change, require at least 12 characters. Allow spaces and
  passphrases without mandatory character types. Reject whole-password matches against a list
  of known compromised passwords. Never send plaintext passwords or complete password hashes
  to an external screening service (AUTH-002, AUTH-021, AUTH-027).
- For the demo, use a local blocklist. Later, supplement it with Have I Been Pwned's
  partial-hash lookup. When the external service is unavailable, continue local screening.
- Identity is unique; duplicate identities are rejected (AUTH-016). Email uniqueness is case-insensitive.
- One user may belong to many workspaces (AUTH-017).
- Deleting a user must **not** delete shared workspace resources (AUTH-014); workspace-owned data has its
  own lifecycle (PRD-02, PRD-03).
- Being authenticated is necessary but **not sufficient** to access a resource (AUTH-018).
- Authorization is always evaluated server-side (AUTH-019).
- Automatic provider linking requires verified email ownership on both sides (AUTH-024).
  An unverified password account requires deliberate linking with proof of both identities,
  even when the verification gate is off.
- Logout invalidates only the current session; a password reset invalidates all of the user's sessions
  (AUTH-021, AUTH-022).
- Authentication responses do not reveal whether an account exists, except the "unverified" outcome,
  which is only returned after a correct password (AUTH-003).
- Limit authentication attempts by IP and normalized account identifier, including nonexistent
  identities. Repeated failures trigger temporary cooldowns. Avoid permanent account lockout.
  Rate-limit registration, email resend, password reset and provider entry points as well.

## Account deletion rollout (Q15)

- **Demo (S06)** Record `deletionRequestedAt`, set `deletion_requested`, revoke all sessions,
  block sign-in and record an audit event. Preserve the identity, workspace ownership and data.
  Tell the user deletion is pending. No countdown, self-service recovery or automatic cleanup runs yet.
- **Recovery** Add email confirmation, a configurable 30-day grace period, a reminder before deletion
  and secure cancellation that restores access. Give existing requests fresh notice and the full
  recovery window starting from that notice, regardless of the original request date.
- **Permanent deletion** After the window expires, a retryable worker rechecks eligibility and
  ownership before deleting personal data across modules. Never cascade into shared workspaces.
  Complete recovery, cleanup and the retention policy before accepting real users.

## Acceptance cases

- Login and refresh set separate Secure, HttpOnly cookies for access and refresh. Neither credential
  appears in the response body. Reloading with a valid access cookie needs no token renewal.
- At 15 minutes after issuance, the API rejects the expired access JWT even if presented again.
  An eligible refresh session can obtain a fresh 15-minute JWT without another login, subject to service availability and rate limits.
- A user signs in on two devices on day 0 and updates their profile on one device on day 3.
  With no further user activity, the idle device requires sign-in on day 7 and the other on day 10.
  Background polling and automatic renewal on either device leave those deadlines unchanged.
- A daily user renews five minutes before the 30-day deadline. At the deadline, both protected
  requests and renewal fail until the user signs in again.
- A forged request from an untrusted origin cannot change account data, renew a session or log the
  user in or out, even with cookies attached.

- A new user can register, authenticate, and reach workspace selection. With no workspaces, the
  handoff prompts the user to name and create their first workspace. PRD-02 owns creation and
  switching. Joining another user's workspace is deferred under Q1.
- An authenticated user can update display name and preferences and see the change persisted.
- An expired session forces re-authentication without exposing prior content.
- Repeated failed logins from one IP or against one account trigger temporary throttling,
  including attempts from multiple IPs. Responses do not reveal account existence. After the
  cooldown, a valid login can succeed. Unrelated accounts remain usable within the IP limit.
- At registration, reset and password change, reject an unlisted 11-character password and
  accept an unlisted 12-character lowercase passphrase containing a space.
  Reject a known compromised password even when it meets the length requirement. Prompt for a
  different password and leave any existing credential unchanged.
- Select “Sign out all other sessions” in account settings. The current session and tabs sharing it
  still work. All other sessions for that user immediately lose access and cannot renew. Repeating
  the action with no other sessions succeeds. Other users' sessions remain unchanged.
- Tabs sharing a session count once. Separate browser logins count individually. Expired and
  revoked sessions do not count. Renewal leaves the original sign-in order unchanged.
- With five active sessions, a failed login changes nothing. A sixth successful login invalidates
  the oldest session's access and refresh credentials while the four others remain usable.
- With four active sessions and two simultaneous successful logins, both new sessions work,
  the oldest original session is revoked and exactly five sessions remain active.
- Immediately after revocation commits, a protected request with an affected, unexpired JWT fails
  and the corresponding refresh credential cannot renew. Test logout and detected reuse on one
  session, and password reset, deletion request and suspension across all sessions.
- An authorized operator suspends and restores an active account. Access is denied while suspended.
  After restoration, new sign-in succeeds and old credentials remain invalid. Both actions produce
  audit events. An unauthorized caller cannot change account status. Restoration cannot cancel a
  deletion request.
- Without re-authentication and explicit confirmation, the account remains unchanged.
- After confirmation, the request timestamp and audit event exist, sign-in and session renewal fail
  on every device, and workspace ownership and data remain intact.
- Change the password on a laptop while signed in on a phone. The laptop receives fresh credentials
  without another login. Both devices' old JWTs and refresh credentials fail immediately. The phone must sign in again.
- A forgotten password can be reset through an emailed link. A reset revokes all sessions and requires a fresh login.
- An OAuth-only user can set a valid password after proving fresh authentication with their linked
  provider, then sign in with their verified email and password. Missing or mismatched provider
  proof leaves credentials and sessions unchanged. An existing password requires the password-change flow.
- Two tabs needing renewal together coordinate one refresh and both resume work.
- If two requests present the same credential within the 15-second grace period, both may return the
  current credential when the session, services, keys, lineage and limits permit. If no later rotation
  commits before delivery, either response order leaves a usable cookie. A later rotation or an outage
  can leave an older cookie subject to its original grace and replay rule. At 32 committed rotations in
  15 seconds, further new rotations are temporarily rejected without consuming credentials.
- Rotate R1 through R5. Replay R1 more than 15 seconds after its rotation, even if R4 just rotated.
  Only that family is revoked. R5 and the family's unexpired access JWTs fail immediately.
- Scheduled cleanup removes expired refresh history and preserves every active family's history.
- A user can sign in with Google and with GitHub; a first-time provider sign-up produces an Active account.
- A provider sign-in with a matching verified email links to an existing account with proven email ownership.
  A matching unverified password account never auto-links, even with the gate off. Deliberate linking
  requires both existing account re-authentication and provider authentication. A provider identity
  already linked to a different user cannot be transferred by linking.
- With the verification gate on, an unverified login is rejected with a distinct, actionable outcome and
  a resend option.
- With the verification gate off, registration yields an immediately usable Active account without email
  delivery being required. Its email remains unverified until a valid verification link is consumed.
- A private local inbox receives verification and reset messages for test users. Tokens stay out of
  application logs and public responses. Production refuses the test transport.

### Cross-module acceptance (PRD-02)

- A user with two workspaces can switch between them after authenticating.
- No workspace resource is reachable by an authenticated user who is not a member of that workspace.

## Security and privacy

- All protected operations require authentication and server-side authorization (AUTH-019).
- Credentials and tokens must never appear in logs (PRD-11). Passwords are stored only as
  a salted, memory-hard hash. Provider sign-in tokens are not retained beyond establishing identity.
- Coordinate refresh across tabs. Allow duplicate requests for 15 seconds after rotation only while
  the session remains valid. Retain every consumed refresh token hash and its rotation time until
  session expiry. Later reuse revokes the affected session family (AUTH-022, ADR-003).
- Account deletion respects retention and does not cascade into shared workspace data (AUTH-014).
- Audit events for account lifecycle actions (PRD-11).
