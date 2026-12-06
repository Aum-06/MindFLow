# ADR-010 — Application-Owned Authentication

**Status:** Proposed
**Date:** 2026-12-06
**Deciders:** (pending review)
**Related:** [`TECH_STACK_AND_ENGINEERING.md`](../TECH_STACK_AND_ENGINEERING.md) §6, [PRD-01](../../prds/PRD-01-AUTH-AND-USER-MANAGEMENT.md), [PRD-11](../../prds/PRD-11-ADMINISTRATION-SECURITY-AND-GOVERNANCE.md), open decision **Q21**

---

## Context

The initial architecture baseline selected a managed identity provider (Clerk) for registration, login,
session management, and identity. The product deliberately separates **authentication** (who a user is,
PRD-01) from **authorization** (what a user may access, PRD-02/PRD-11), and the application owns
authorization regardless of the authentication mechanism.

The project's initial goal is a small, demoable release built as a learning vehicle for production-grade
backend engineering. Auth mechanics (credential storage, session/token handling, verification, reset) are
a core part of that learning surface, and the product is pre-launch with no external users or compliance
obligations that would favor a managed provider.

## Problem

Decide how the initial release authenticates users, given that the application already owns all
authorization: adopt the managed-provider baseline, or implement authentication inside the application?

## Options considered

1. **Managed provider (Clerk)** — the earlier baseline. Pros: minimal implementation, provider-managed
   session/verification, lower security-surface risk, faster to a working login. Cons: less control over
   mechanics; an external dependency and cost for a no-launch project; less of the intended learning.
2. **Application-owned authentication (roll your own)** — implement registration, login/logout, sessions
   and token handling, password hashing, email verification, and password reset in the API. Pros: full
   control; maximum learning on the intended subject; no external identity dependency; authorization model
   unchanged. Cons: the application now owns a real security surface and must get hashing, session
   rotation, verification, reset, and rate limiting right.
3. **Hybrid (managed identity + application sessions)** — provider-issued identity with application-managed
   sessions. Pros: shares load. Cons: mixed ownership and two sources of session truth; more moving parts
   than the project needs.

## Decision

Adopt **application-owned authentication** for the initial release. The application implements:

- Registration, login, logout, and account lifecycle to the extent required by PRD-01.
- Session/token issuance, secure storage, transport, rotation, and expiry (AUTH-005/006/007).
- Password hashing with a maintained, salted, memory-hard algorithm.
- Email verification (AUTH-003) and password reset.
- Rate limiting on authentication endpoints (PRD-01 §15; PRD-11 SEC-007).

Social/OAuth sign-in and enterprise SSO remain out of scope initially (PRD-01 §4).

This **supersedes** the earlier Clerk direction (previously planned ADR-009/ADR-010 in different drafts;
the authoritative index is [`../README.md`](../README.md)). Authorization is unaffected: membership, roles,
and tenant isolation remain application-owned per PRD-02/PRD-11.

## Trade-offs

- The application owns a security surface that a managed provider would have carried — accepted as the
  intended learning and mitigated by following established patterns and the engineering standards.
- More implementation work in Phase 1 than a drop-in provider — accepted; the project is not launch-bound.
- Fewer managed conveniences (social login, provider session UI) in the first release.

## Consequences

- Positive: no external identity dependency or cost; direct control over the identity boundary; the
  authentication module is a first-class part of the codebase and its tests.
- Negative: responsibility for credential and session security; must implement verification/reset flows
  that a provider supplies.
- Follow-up: define the concrete auth module (routes/service/repository), password-hashing choice, session
  strategy, and the exact limited set of PRD-01 requirements in scope in the Phase 1 feature spec.

## Revisit conditions

- A real launch requirement (compliance, SSO, social login at scale) makes a managed provider materially
  cheaper than owning the surface.
- Measured security incidents or audit findings traceable to the application-owned implementation.
- Scaling/operational cost of owning session infrastructure exceeds the benefit.
