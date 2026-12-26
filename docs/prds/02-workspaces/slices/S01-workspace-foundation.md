# PRD-02 S01 — Workspace foundation

**Status:** Merged in [PR #33](https://github.com/Aum-06/MindFLow/pull/33) at `d317d05`; scope, role matrix and ownership constraints approved on 2026-12-26 against `5e7bd5a`.

**Implementation base:** `main` at `5e7bd5a` (PR #32), including authentication S01 [#24](https://github.com/Aum-06/MindFLow/pull/24), S02 [#26](https://github.com/Aum-06/MindFLow/pull/26), and S07 [#31](https://github.com/Aum-06/MindFLow/pull/31). The workspace plan and PRD accompanied the brief in PR #33.

## Outcome and scope

An authenticated user can create a named workspace with an optional description, initialized settings and exactly one Owner membership, list their own workspaces and retrieve one they belong to. Workspace authorization uses the current server-verified identity and membership on every request. A guessed ID or client-supplied role never grants access. No UI is delivered in this slice.

**Requirements:** WS-001–003 service portions; WS-005, WS-010–017, WS-020 and WS-022 foundations. WS-003's prompt, WS-005's active browser context and later resource isolation are not complete here. See [requirements and rules](../PRD.md) and the [module plan](../PLAN.md). Q1 makes the demo owner-only while requiring four roles; Q4 and Q19 defer resource visibility and collaboration. Q18 does not block this slice.

## Proposed contract and implementation

- Add authenticated `POST /api/workspaces`, `GET /api/workspaces` and `GET /api/workspaces/:id`. Create accepts only a nonblank trimmed name and optional description, with explicit bounded lengths and strict input validation shared by future settings; choose and document the exact limits in implementation. Return the created workspace and the caller's role. List returns only current memberships, including an empty array for a successful empty result; detail returns only an accessible workspace. Malformed input returns 400, absent or invalid session 401, and missing or inaccessible IDs the same 404 response. Database failure is an error, never an empty list or a successful creation.
- Reuse or extract the existing auth session validation, including revocation, expiry and account status, rather than accepting identity from the request body. Apply the existing allowed-Origin and `X-MindFlow-Request` protection to the write endpoint; preserve the API's error shape and avoid sensitive logging. The server derives owner and role; reject extra identity or role fields.
- Add PostgreSQL workspace and membership records, with a four-value role enum, unique `(workspaceId, userId)`, foreign keys and indexes for member lookup. Initialize name, nullable description and an empty settings object; do not invent preferences. Create workspace and Owner membership in one transaction. Enforce exactly one owner durably, including against direct writes: proposed design stores a required owner user reference on the workspace, requires its corresponding Owner membership through a deferred composite foreign key, and uses a partial unique index to prohibit a second Owner. Ensure the referenced membership is constrained to the same workspace and owner role; verify migration ordering and deletion/update behavior. Restrict user deletion rather than cascade shared workspace data. Any alternative must provide equivalent database guarantees, including at commit.
- Centralize authorization as workspace-specific actions, default-deny for unknown roles/actions, resolved from persisted membership. Proposed matrix for this slice and the S04 settings boundary:

| Action | Owner | Admin | Member | Viewer |
| --- | --- | --- | --- | --- |
| Create workspace for self | Allow | Allow | Allow | Allow |
| List own memberships / read a joined workspace | Allow | Allow | Allow | Allow |
| Edit workspace name or description | Allow | Deny | Deny | Deny |

Creation is an authenticated user action, independent of a role in another workspace. The settings action is a tested policy boundary only; its endpoint belongs to S04. This matrix does not decide permissions for future resources or team administration. Expose no role assignment or membership management endpoint. Later resource modules must perform their own scoped lookup and enforce their own action policies; this foundation does not claim resource-level authorization is implemented.

## Evidence and acceptance

- On a migrated disposable PostgreSQL database, create with and without a description; verify persisted settings, owner identity and exactly one Owner membership after reconnecting. Failed membership insertion rolls back the whole creation. Direct attempts to commit a workspace without the matching Owner, add a second Owner, remove or demote the sole Owner, duplicate a membership, or reference missing users/workspaces fail. Verify the constraints remain effective across transactions, including concurrent attempts.
- Through the real authenticated API, a user sees their workspaces only; an unrelated user cannot list or fetch a known ID. Membership in one workspace does not confer access to another. Test all four roles using test-only memberships against read and settings authorization, including Viewer write denial, unknown action/role denial and fresh membership checks. Creation cannot be used to assign another owner or role.
- Reject blank, oversized, malformed or extra fields without writing; verify missing, expired, revoked and suspended sessions are denied, and missing/untrusted origin or request header denies creation. An injected database failure yields an error without partial state. Accessible versus inaccessible detail responses do not disclose workspace existence.
- Follow existing PostgreSQL integration test conventions (`TEST_DATABASE_URL`) and API route tests; cover a fresh migration and constraints as well as route behavior. Run affected tests and `pnpm verify`; report skips and environment limitations. No browser flow changes are planned. Existing [handoff tests](../../../../apps/web/tests/features/workspace/WorkspaceHandoff.test.tsx) cover a fixture, not this service.

## Exclusions and dependencies

First-workspace prompt and home are S02; switching and restoration are S03; settings edits are S04. Invitations, membership changes, ownership transfer, deletion, usage, knowledge resources and resource-level controls are excluded. No workers or new external services are introduced. A development PostgreSQL database and migration are required; no new secret or environment variable is anticipated. The proposed ownership constraint needs careful migration and future transfer design; ownership transfer must update the matching references atomically and is not authorized by this brief.

## Approval and decisions

The user approved this brief, including the proposed role matrix and ownership constraints, against base `5e7bd5a` on 2026-12-26. Exact input length limits remain an implementation choice. No additional product decision is identified as blocking; resolve any implementation-discovered conflict before proceeding. Assess whether an ADR is warranted without changing existing ADR status.

Implementation uses a trimmed name of 1–100 characters and an optional trimmed description of up to 2,000 characters.

## Verification evidence

On `codex/prd-02-s01-workspace-foundation`, lint, typecheck, available tests, build and `pnpm docs:check` passed. The S01 migration and earlier database and API suites passed on the temporary Neon branch `test-prd02-s01-workspace`, copied from development. On 2026-12-26, all three migrations also applied to the empty `s01_fresh_verification` database on that temporary branch. The revised concurrent ownership test passed there via the pooled endpoint, including a held row lock and a competing transaction's lock timeout. After intermittent Neon connection failures, the focused workspace API integration suite passed on retry (2 tests). Independent change and security reviews identified and re-reviewed fixes for unsafe JSON parsing errors and the persisted-membership policy boundary; no further code blockers were reported. The temporary Neon branch and fresh test database remain present.

`pnpm verify` passed with the unrelated untracked S03 prototype temporarily moved aside and restored afterwards; its formatting otherwise blocks the repository-wide check. PostgreSQL integration cases are skipped in the ordinary verify run and were run separately against Neon as described above. No workspace UI is delivered in this slice.

PR #33 merged into `main` at `d317d05` after GitHub CI and Security passed on head `cbaf364`. The feature branch was deleted locally and remotely after the merge was confirmed.

On 2026-12-26, at the user's request, the S01 migration was also applied successfully to the Neon `development` branch used by the local application. The endpoint was verified against that branch before applying it.
