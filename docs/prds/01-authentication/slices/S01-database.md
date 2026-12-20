# S01 — Database foundation

Merged in [PR #24](https://github.com/Aum-06/MindFLow/pull/24) at `fdcd2b0` · Approved 2026-12-19 · [AUTH-002, AUTH-016, AUTH-017](../PRD.md) · ADR-002 and ADR-003

Enable the API to detect an unavailable auth database. This slice prepares storage. Registration, session endpoints, worker integration and UI belong to later changes.

- Add a shared Prisma client and a versioned PostgreSQL migration for identities, provider accounts, sessions, refresh history and verification/reset tokens. Store token hashes.
- Support multiple consumed refresh tokens per session family (AUTH-022). Verify unique hash lookup, the family foreign key and a separate rotation timestamp per token. Confirm the first hash still resolves after four rotations.
- Store `lastActivityAt` and a fixed `expiresAt` per session independently of refresh rotation for the seven-day inactivity and 30-day absolute limits (AUTH-006).
- Persist session revocation state and support distinguishing pre-change credentials from fresh ones after a password change (AUTH-007, AUTH-027).
- Support `suspended` and `deletion_requested` account states and nullable `deletionRequestedAt` for S06 (AUTH-013, AUTH-026). Lifecycle commands and audit events belong to S06. Scheduling and cleanup are deferred.
- Validate DATABASE_URL on startup. Share one client, close it on shutdown and keep connection details out of logs.
- Test a missing URL, a healthy database (GET /ready returns 200) and a failed probe (503 with database down). Liveness stays independent of storage.
- Validate the schema and apply the migration to a fresh local development database. Check uniqueness and foreign keys, API import and pnpm verify. Record actual outcomes and migration path in the PR.

## Agreed schema decisions

- Store the trimmed, original-case email for display. Generate a lowercase normalized email in PostgreSQL and enforce uniqueness on it. The first release accepts ASCII email addresses. Registration and lookup must use the same normalization and validation rules. Do not remove dots or plus tags. Verify generated-column support with Prisma; use a database constraint if required for compatibility.
- Keep account status (`active`, `suspended`, `deletion_requested`) separate from nullable `emailVerifiedAt`. Require `deletionRequestedAt` when status is `deletion_requested`.
- Store provider accounts with a user foreign key and a unique (provider, provider user ID) pair. Multiple identities from the same provider may belong to one user. Linking rules are implemented in S05.
- Store current and consumed refresh-token hashes in one table linked to a session. A null `rotatedAt` identifies a current token. Enforce unique hashes and at most one current token per session. Each row records its credential version. Retain consumed history until session expiry.
- Store a credential version on each session, initialized to 1. Later auth flows must check it for access credentials and invalidate pre-change refresh credentials, including during the grace period. S02 and S04 own the corresponding atomic behavior.
- Store verification and password-reset tokens in separate tables, each with a user foreign key, unique hash, creation time, expiry and nullable consumption time. Later slices enforce single use and define cleanup.
- Block physical deletion of a user while related sessions, provider accounts or verification/reset tokens exist. Deleting a session cascades to its refresh-token rows. A deletion request retains the user and data. Later workspace schemas must protect shared workspace data.
- Store timestamps in UTC. Index sessions by user ID and token tables by their parent ID and unique hash. Test uniqueness, the current-token constraint, foreign keys and deletion behavior against PostgreSQL.

The historical PR 10 schema is available with `git show abb2e77:docs/prds/prd-01-slices/S1-database-bootstrap.md`.
The current main baseline at `d8351e0` removed the earlier database bootstrap. Use the current main
as the intended base after checking its latest state and incorporate the reviewed requirements above.

## Local verification

On `codex/s01-database-foundation`, based on `ed3472c`, the initial migration applied to a fresh disposable PostgreSQL 16 database. The database integration test passed with `TEST_DATABASE_URL` set to that migrated database, including generated email writes, identity uniqueness, token constraints, four rotations and deletion relationships. The running API returned readiness 200 with the database available, then 503 after it stopped, while liveness returned 200. Focused API tests, Prisma schema validation, `pnpm verify` with database integration enabled, and `pnpm docs:check` passed. Independent change and security reviews completed; shutdown and real-client log redaction were reviewed but not directly tested. No PR or merge is implied.

The same migration was subsequently applied to the Neon `mindflow` project's `development` branch. The PostgreSQL integration test passed against Neon after increasing its timeout for network latency, including separate rotation timestamps and a missing-session foreign key. The local API loaded the root `.env` and returned readiness 200 against Neon. The separate `production` branch is provisioned but has not been migrated or protected.

The readiness probe has no explicit application-level timeout. A database call that does not settle could leave readiness requests pending; the underlying connection timeout behavior has not been verified. Shutdown and real-client error-log redaction remain reviewed in code rather than directly tested.

The follow-up verification reran the Neon integration test, focused API tests, Prisma validation, `pnpm verify` and `pnpm docs:check`. Independent change and security reviews found no confirmed blocking defect. The standard `pnpm verify` run skips the database integration test unless `TEST_DATABASE_URL` is set; the Neon test was run separately. CI and Security passed on the reviewed PR head before merge.
