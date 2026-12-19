# S01 — Database foundation

Draft for approval · [AUTH-002, AUTH-016, AUTH-017](../PRD.md) · ADR-002 and ADR-003

Enable the API to detect an unavailable auth database. This slice prepares storage. Registration, session endpoints, worker integration and UI belong to later changes.

- Add a shared Prisma client and a versioned PostgreSQL migration for identities, provider accounts, sessions, refresh history and verification/reset tokens. Store token hashes.
- Support multiple consumed refresh tokens per session family (AUTH-022). Verify unique hash lookup, the family foreign key and a separate rotation timestamp per token. Confirm the first hash still resolves after four rotations.
- Store `lastActivityAt` and a fixed `expiresAt` per session independently of refresh rotation for the seven-day inactivity and 30-day absolute limits (AUTH-006).
- Persist session revocation state and support distinguishing pre-change credentials from fresh ones after a password change (AUTH-007, AUTH-027).
- Support the `deletion_requested` account state and nullable `deletionRequestedAt` timestamp for S06 (AUTH-013). Scheduling and cleanup are deferred.
- Validate DATABASE_URL on startup. Share one client, close it on shutdown and keep connection details out of logs.
- Test a missing URL, a healthy database (GET /ready returns 200) and a failed probe (503 with database down). Liveness stays independent of storage.
- Validate the schema and apply the migration to a fresh local development database. Check uniqueness and foreign keys, API import and pnpm verify. Record actual outcomes and migration path in the PR.

The historical PR 10 schema is available with `git show abb2e77:docs/prds/prd-01-slices/S1-database-bootstrap.md`.
The current main baseline at `d8351e0` removed the earlier database bootstrap. Use the current main
as the intended base after checking its latest state and incorporate the reviewed requirements above.
