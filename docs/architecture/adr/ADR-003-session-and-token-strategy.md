# ADR-003 — Session and Token Strategy

**Status:** Accepted

Use hybrid sessions.

- **Access credential:** a short-lived JWT (minutes-scale TTL), signed symmetrically from a server-side
  secret, sent as `Authorization: Bearer` and held by the SPA in memory only (never `localStorage`).
- **Refresh credential:** an opaque, high-entropy credential stored **hashed** in the relational
  database (Postgres via Prisma), delivered in a `Secure`, `HttpOnly` cookie scoped to the refresh
  endpoint. It is **rotated on every renewal**. A rotated credential reused **after a short grace window**
  (~15 s) revokes the entire session family (theft detection); within the grace window it is accepted, so
  ordinary concurrent refreshes (two tabs, a retried fetch) do not cause a false logout. The grace window
  is a deliberate relaxation of strict single-use rotation (added 2026-12-13).
- **Revocation semantics:** logout invalidates the current session family; password reset (AUTH-021) and
  password change (AUTH-027) invalidate **all** of a user's sessions; account deletion
  (AUTH-013) revokes all sessions.
- **Transport/origin:** application origins are treated as a single site — in development the SPA proxies
  API calls so the cookie is first-party; in production web and API share a registrable domain — with the
  cookie `SameSite=Lax`, which also provides baseline CSRF protection for state-changing requests.
- **Store choice:** refresh/session state lives in Postgres (durable, auditable, transactional with user
  rows); Redis remains reserved for rate limiting, not session truth.
- **Password hashing:** argon2id (salted, memory-hard).
- **Token handling model:** the SPA model, not a BFF.

Short access lifetimes bound the delay before revocation takes effect. The concurrency window trades immediate reuse detection for reliable multi-tab renewal. Test both sides of the window.
