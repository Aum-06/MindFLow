# S02 — Application-owned email/password authentication

**Status:** In progress. The owner approved the simplified design. [Previous design](S02-authentication-previous-design.md) · [Requirements](../PRD.md) · [ADR-003](../../../architecture/adr/ADR-003-session-and-token-strategy.md).

Implement registration, sign-in, sign-out and a protected page with responsive layouts. MindFlow owns users and sessions; use established libraries for Argon2id password hashing and session management. PostgreSQL stores session credential hashes; use an opaque HttpOnly, SameSite=Lax cookie, Secure on HTTPS, and check account and session state on each protected request. Sessions expire after 30 days and logout revokes the current session. Registration and failed sign-in must not reveal account existence. Apply basic endpoint rate limits and CSRF and Origin protection.

Exclude verification, recovery, provider sign-in, workspace access, rotating refresh tokens, Redis, session limits and scheduled cleanup. Review production readiness before accepting real users.

Test registration, duplicates, sign-in failures, session persistence, expiry, revocation, protected access, CSRF and origin checks, and rate limits. Run affected tests and `pnpm verify`, and exercise changed UI flows in a browser. Independent security review has not been performed.
