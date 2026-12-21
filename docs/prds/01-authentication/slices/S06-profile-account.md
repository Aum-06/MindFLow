# S06 — Profile and account lifecycle

**Status:** Merged in [PR #29](https://github.com/Aum-06/MindFLow/pull/29); the user approved the scope and settings UI prototype. **Intended base:** `main` at `c8f8d2c` or its successor containing S02 (PR #26, merged; closeout PR #27). [Settings UI prototype](S06-settings-prototype.html) · [Requirements](../PRD.md) · [Session ADR](../../../architecture/adr/ADR-003-session-and-token-strategy.md).

## Outcome and scope

An authenticated password user can view and update their display name, theme and timezone, inspect their read-only email and verification status, sign out other sessions, and request account deletion after password re-authentication and explicit confirmation. An authorized operator can suspend or restore an account with an audited internal command. Covers AUTH-008–010, AUTH-012 (profile and other-session sign-out only), AUTH-013–014 and AUTH-026.

Exclude password change (S04), provider re-authentication (S05), email change, profile image, language and notifications, device lists, workspace creation, administrative UI, account recovery and permanent cleanup. Deletion means deactivation pending later processing, not immediate erasure. Production hardening follows the core product.

## Approach

- Add protected profile read/update and account-action endpoints using the existing server-derived user and session identity; never accept a target user ID for self-service. Validate display name, the three theme values and IANA timezone identifiers on the server. Preserve changes on validation or network failure and render accessible feedback. Apply the saved theme, including system preference, across the app.
- Reuse existing session checks, CSRF/origin defenses and password verification. Rate-limit password re-authentication. Sign out other sessions for the current user while preserving the initiating session; repeated requests succeed harmlessly. Use database transactions for status changes, revocations and audit records so failures cannot leave partial effects.
- Deletion requires a current password and an explicit confirmation in the same request. Set the request timestamp and status, revoke all sessions, write the audit event, clear cookies, and show a pending-deletion confirmation without promising a date. Preserve all workspace and user data.
- Provide an internal CLI command for suspension and restoration, restricted to operators with authorized execution and development database access; never expose it as a public HTTP endpoint. Require a self-reported operator identifier and record it as such with target, action and timestamp, without credentials. This identifier is not verified proof of identity. Suspend revokes all sessions; restore only suspended accounts and never restores sessions or cancels a deletion request.

## Data and configuration

Add persisted theme and timezone with documented defaults for existing users, and a minimal durable lifecycle audit record with actor, target, action and timestamp. Existing `User` status and deletion timestamp and `Session` revocation fields provide the remaining foundation. Add a migration and update database types. No email service or new paid service is required. Confirm timezone default in the implementation plan.

## Acceptance and verification

- Profile values survive reload and a new session; email and verification status cannot be modified. Invalid values are rejected without changing persisted data; one user cannot read or update another user's profile.
- Signing out other sessions immediately blocks their protected requests and refresh, keeps the current session and its tabs usable, leaves other users untouched, and succeeds when repeated.
- A wrong password, absent confirmation, expired session, untrusted origin or failed transaction leaves the account and sessions unchanged. A successful deletion request records the timestamp and audit event, revokes every session, blocks sign-in, preserves data and shows pending status.
- An authorized operator can suspend and restore a user; suspension immediately blocks existing credentials and sign-in, restoration requires a new sign-in, and both actions are audited. Unauthorized execution fails; restore cannot undo a deletion request. Repeated commands do not create duplicate state changes or misleading audit records.
- Extend the existing API route, flow and database integration tests for authorization, validation, transactions, session revocation and audit behavior. Exercise settings, error states, confirmation and responsive layouts in the browser; run affected tests and `pnpm verify`.

## Decisions and review

The user approved a self-reported operator identifier for the demo, with command access limited by the development environment and database access. It is not a verified identity. The user approved the settings UI prototype and the overall slice scope.


## Verification evidence

- `pnpm verify` passed on the implementation; database integration tests were skipped in that run.
- Both migrations deployed to an isolated temporary PostgreSQL 16 database. Authentication and S06 integration suites passed, including profile validation, cross-user isolation, revocation, deletion, suspension, restoration, stale login, row-lock interleaving and audit rollback.
- Independent change and security reviews were performed; findings were addressed. The security reviewer noted that future password-change work must increment the lifecycle version.
- Browser verification used a disposable local API fixture: signed-out access, profile save and validation feedback, other-session action, deletion confirmation, wrong-password feedback, pending status, and a 390px layout were exercised. The browser fixture simulated API responses; PostgreSQL integration tests exercised the real server logic separately.
- Vercel routing commit `eb339a5` is merged in PR #28; S06 is rebased onto `da6c209` and adds the `/settings` rewrite. The routing configuration check, web tests and `pnpm verify` passed; database integration tests were skipped in that verify run. Independent routing review found no rule conflict. The Vercel preview and live production settings route loaded directly; the preview API rewrite returned the unauthenticated backend response. The API destination is hard-coded to the existing Render service for previews as well as production; confirm an isolated target and allowed origin before preview writes.

### Verification mapping (latest run)

- Profile persistence, rejection of invalid values without changes, and account isolation: PostgreSQL route integration tests. Browser save, validation feedback and reload were exercised against a disposable fixture.
- Other-session sign-out: integration tests cover repeat requests, the current session staying active, and the other session being rejected for profile, refresh and theme access.
- Deletion: integration tests cover wrong password, absent confirmation, untrusted origin, timestamp, audit record, session revocation and blocked sign-in. Expired-session deletion and forced audit-write failure during deletion are tested for unchanged account and session state.
- Suspension/restoration: integration tests cover repeated commands, sign-in denial, revoked old credentials, stale login and audit rollback. A restricted database role can connect but the CLI is denied table access and leaves account, sessions and audit unchanged; operator identity remains self-reported.
- Theme: focused web tests cover unavailable browser storage, stale response ordering and signed-out startup. PostgreSQL tests cover theme read using access or refresh identity, missing/wrong-kind tokens, and expired, revoked or suspended sessions.
- Browser checks after theme changes used a local API fixture; signed-in production settings and cookie behavior remain unverified. Preview API rewrites target the existing Render service. CI and Security passed for PR #29.
- Independent change and security reviews completed; the identified theme/storage issues were corrected and re-reviewed. An in-flight profile or theme read can still complete after a concurrent revocation; subsequent protected requests are rejected.

- Closeout verification: `pnpm verify`, `pnpm test:coverage` and `pnpm docs:check` passed with a disposable migrated PostgreSQL database. GitHub CI provisioned PostgreSQL, ran migrations and passed; Security passed. The S06 SQL migration was tested on a temporary Neon branch copied from production. After merge, Render reported that the migration was applied successfully and the API was live; Vercel reported the frontend deployment ready.
