# S4 — Password Reset & Password Change

**PRD:** PRD-01 · **Requirements:** AUTH-021, AUTH-027 · **Depends on:** S3 (email service), S2 (sessions) · **Branch:** `feature/auth-s4-password-reset-and-change` · **Status:** Stub

> **Stub — expand to a full spec before building** (`WORKFLOW.md` §5.3). Decisions below are already made
> and must not be re-litigated.

## Goal

Two credential-changing flows, both session-revoking, both reusing S3's email transport/templates.

## Decisions already made (keep)

- **Reset request:** uniform response whether or not the email exists (no enumeration); token hashed at
  rest, single-use, expiring (default **1h**); tight rate limit; link `${WEB_BASE_URL}/reset-password?token=…`.
- **Reset confirm:** set new `passwordHash` (argon2id), mark token consumed, **revoke ALL of the user's
  sessions**, clear refresh cookie. *(Confirm with the product owner whether reset also sets
  `emailVerifiedAt` — proving mailbox control — or omits it; record the choice.)*
- **Password change (authenticated):** re-authenticate with `currentPassword`; wrong → `401` generic;
  OAuth-only accounts (no password) get a clear error; on success **revoke all *other* sessions**, keep
  the current one. Reusing the same password is allowed (default).
- Reset has **no off-switch** — it must email a link, so pre-domain it only works via the `log` transport
  or a verified domain.
- Reuse `revokeAllSessions` / `revokeOtherSessions` helpers from S2/S3; do not duplicate logic.

## Endpoints

`POST /api/auth/password/reset-request` (public, very strict) ·
`POST /api/auth/password/reset-confirm` (public, strict) ·
`POST /api/auth/password/change` (authed).

## Done when (expand into tests)

- Reset round-trips; after reset the old password fails and **all** prior sessions are invalid.
- Reset-request responses reveal nothing about account existence.
- Change revokes other sessions, keeps the current; wrong current password → `401`; OAuth-only → clear error.
- Gate: `lint + format:check + typecheck + test + build`.
