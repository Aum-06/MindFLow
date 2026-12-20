# ADR-003 — Session Strategy

**Status:** Accepted for S02 by project owner. [Previous design](S02-previous-session-adr.md).

MindFlow owns authentication and stores account and session state in PostgreSQL. Use established libraries for password hashing, secure random values and session management. Email/password accounts use Argon2id.

A successful sign-in creates an opaque server-side session. Send its credential only in a host-only, HttpOnly, SameSite=Lax cookie, Secure on HTTPS; store only a hash of the credential. Check the session and account state on each protected request. Use a 30-day absolute expiry; expired or revoked sessions are rejected. Logout revokes the current session before reporting success. Authentication does not grant workspace access.

Protect browser mutations, including registration, login and logout, against CSRF and enforce approved origins. Apply basic route-specific rate limits. Registration and failed login responses must not reveal whether an email is registered. Keep credentials out of logs.

S02 does not use access JWTs, rotating refresh credentials, Redis, a five-session cap or scheduled cleanup. Revisit distributed throttling, idle expiry and cleanup before a production release or when needed. Existing unused S01 refresh storage can remain until a later migration.
