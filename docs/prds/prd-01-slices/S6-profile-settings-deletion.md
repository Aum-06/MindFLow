# S6 — Profile · Settings · Deletion Request

**PRD:** PRD-01 · **Requirements:** AUTH-008/009/010/012/013/014/026 · **Depends on:** S2 · **Branch:** `feature/auth-s6-profile-settings-deletion` · **Status:** Stub

> **Stub — expand to a full spec before building** (`WORKFLOW.md` §5.3). Decisions below are already made
> and must not be re-litigated.

## Goal

Self-service surface for the user's **own** account: view profile, update display name + preferences,
request deletion, and enforce the **Suspended** state. Self-only — never accept a user id from the client.

## Decisions already made (keep)

- Endpoints: `GET/PATCH /api/users/me`, `PATCH /api/users/me/preferences`,
  `POST /api/users/me/deletion-request`. **Consolidate** with S2's `/api/auth/me` (one owner of profile data).
- Resolve the user from `req.auth.userId` only; no cross-user path exists.
- **Deletion (Q15 default):** set `status = deletion_requested`, **revoke all sessions**, clear cookie,
  **block login**, emit `account_deletion_requested`; **do not delete the row or touch workspace data**.
  Purge + PRD-02 ownership-transfer safeguard are deferred to PRD-02/PRD-11.
- **Suspended (AUTH-026):** `suspended` accounts cannot sign in (reject with a clear code); no self-service
  endpoint to set it (admin action is PRD-11).
- Preferences storage shape decided when building (add a `Json?` column via a new migration if needed).

## Out of scope

Profile image (AUTH-011), email change, admin suspension/reinstatement, actual purge, ownership transfer.

## Done when (expand into tests)

- Update/read own profile and preferences persist; no cross-user access; unauthenticated → 401.
- Deletion request sets status, revokes sessions, blocks login, preserves workspace data.
- Suspended account cannot log in. Gate: `lint + format:check + typecheck + test + build`.
