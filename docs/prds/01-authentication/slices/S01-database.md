# S01 — Database foundation

Draft for approval · [AUTH-002, AUTH-016, AUTH-017](../PRD.md) · ADR-002 and ADR-003

Enable the API to detect an unavailable auth database. This slice prepares storage. Registration, session endpoints, worker integration and UI belong to later changes.

- Add a shared Prisma client and a versioned PostgreSQL migration for identities, provider accounts, sessions and verification/reset tokens. Preserve the previous rotation timestamp for the concurrency grace period. Store token hashes.
- Validate DATABASE_URL on startup. Share one client, close it on shutdown and keep connection details out of logs.
- Test a missing URL, a healthy database (GET /ready returns 200) and a failed probe (503 with database down). Liveness stays independent of storage.
- Validate the schema and apply the migration to a fresh local development database. Check uniqueness and foreign keys, API import and pnpm verify. Record actual outcomes and migration path in the PR.

Before approval, compare the proposed schema against the PR 10 design with `git show abb2e77:docs/prds/prd-01-slices/S1-database-bootstrap.md` and confirm the intended base.
