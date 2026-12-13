# ADR-019 — Session and Token Strategy

**Status:** Accepted
**Date:** 2026-12-09
**Deciders:** Product owner (approved 2026-12-09)
**Related:** [`ADR-010`](./ADR-010-application-owned-authentication.md), [PRD-01](../../prds/PRD-01-AUTH-AND-USER-MANAGEMENT.md), [PRD-11](../../prds/PRD-11-ADMINISTRATION-SECURITY-AND-GOVERNANCE.md), [TECH_STACK_AND_ENGINEERING.md](../TECH_STACK_AND_ENGINEERING.md) §6

---

## Context

`ADR-010` makes authentication application-owned: the application implements registration, login/logout,
session/token issuance and rotation, verification, and reset. PRD-01 requires real session invalidation —
logout (AUTH-007), expiry/invalid handling (AUTH-006), and revocation of all sessions on password reset
(AUTH-021). The frontend is a Vite SPA served separately from the Express API, and the two deploy
independently (Vercel + Railway).

The product requires: real logout and revocation (so a pure stateless token is insufficient), good
horizontal scalability (so a store hit on *every* request is undesirable), and theft detection for a
long-lived credential.

## Problem

How should an authenticated session be represented so that it is scalable, securely stored and
transported, and genuinely revocable — without a session store lookup on every request and without
placing a long-lived bearer credential in reach of JavaScript?

## Options considered

1. **Pure stateless JWT** — nothing stored server-side. Pros: simplest to scale; no session store. Cons:
   logout and revocation are impossible before expiry, so it cannot satisfy AUTH-006/007/021.
2. **Fully stateful server sessions** — an opaque session id in an HttpOnly cookie, looked up on every
   request. Pros: instant revocation, trivial device lists, no crypto to manage. Cons: a store lookup on
   every request; a store outage logs everyone out; heavier to scale.
3. **Hybrid: stateless short-lived access credential + stateful rotating refresh credential** — an
   access token (short TTL, verified locally) plus an opaque refresh credential persisted and rotated on
   every use, with reuse detection. Pros: most requests avoid the store; logout/revocation work; device
   families and "log out everywhere" are possible; theft detection. Cons: a refresh store dependency and
   a short window in which a stolen access token is still valid unless a deny-list is added.
4. **Backend-for-Frontend (BFF)** — the browser holds only a first-party session cookie; a same-origin
   server holds the tokens. Pros: strongest XSS posture (no token in JS). Cons: requires co-locating a
   server with the SPA or collapsing web and API onto one origin, conflicting with the independent-deploy
   architecture.

## Decision

Adopt **option 3** (hybrid), with these concrete choices:

- **Access credential:** a short-lived JWT (minutes-scale TTL), signed symmetrically from a server-side
  secret, sent as `Authorization: Bearer` and held by the SPA in memory only (never `localStorage`).
- **Refresh credential:** an opaque, high-entropy credential stored **hashed** in the relational
  database (Postgres via Prisma), delivered in a `Secure`, `HttpOnly` cookie scoped to the refresh
  endpoint. It is **rotated on every renewal**. A rotated credential reused **after a short grace window**
  (~15 s) revokes the entire session family (theft detection); within the grace window it is accepted, so
  ordinary concurrent refreshes (two tabs, a retried fetch) do not cause a false logout. The grace window
  is a deliberate relaxation of strict single-use rotation (added 2026-12-13 — see Trade-offs).
- **Revocation semantics:** logout invalidates the current session family; password reset (AUTH-021) and
  password change (AUTH-027) invalidate **all** of a user's sessions; account deletion
  (AUTH-013) revokes all sessions.
- **Transport/origin:** application origins are treated as a single site — in development the SPA proxies
  API calls so the cookie is first-party; in production web and API share a registrable domain — with the
  cookie `SameSite=Lax`, which also provides baseline CSRF protection for state-changing requests.
- **Store choice:** refresh/session state lives in Postgres (durable, auditable, transactional with user
  rows); Redis remains reserved for rate limiting, not session truth.
- **Password hashing:** argon2id (salted, memory-hard).
- **Token handling model:** the SPA model, not a BFF (option 4 rejected for this phase).

## Trade-offs

- A short-lived access token is not revoked instantly on logout; it remains valid until it expires. This
  bounded window is accepted for the first release (a deny-list can be added later if required).
- The refresh flow depends on the relational database; the database is already a hard dependency, so this
  adds no new failure domain.
- Rejecting the BFF keeps the independent-deploy topology but forgoes its stronger XSS posture.
- The **rotation grace window** slightly widens the interval in which a stolen *previous* token is
  accepted; it is kept short (~15 s) to bound that, and is the standard mitigation for the
  concurrent-refresh false-positive problem (added 2026-12-13).
- The `SameSite=Lax` cookie requires web and API to share a registrable domain in production; if they are
  on unrelated domains the refresh cookie silently fails cross-site (see PRD-01 slice S2).

## Consequences

- Positive: scalable verification on the hot path; real logout and revocation; theft detection via
  rotation + reuse detection; sessions are durable and auditable; no long-lived credential exposed to
  JavaScript.
- Negative: two credentials to manage; a bounded access-token revocation window; the app owns the cookie,
  rotation, and reuse-detection logic and must test them.
- Follow-up work: define exact TTLs, cookie attributes, and rotation/reuse-detection tests in the PRD-01
  feature spec; add Redis-backed rate limiting before running more than one API instance.

## Revisit conditions

- A requirement for immediate access-token revocation (e.g., a security policy or incident) justifies a
  deny-list.
- Web and API are co-located on one origin, making the BFF pattern a cheaper, stronger option.
- Measured refresh-verification latency or database load warrants a read-through cache.
