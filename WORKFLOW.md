# MindFlow development workflow

MindFlow is a workspace for collecting knowledge, searching it, and using retrieved sources in an assistant, research tasks, and workflows. This checkout contains the TypeScript app skeleton. The product modules are planned.

## Local development

Use Node 22.12 or later and pnpm 9.11.0 (pinned in package.json). On first setup, copy `.env.example` to `.env` and fill in development values. Run from the repository root:

```sh
pnpm install --frozen-lockfile
docker compose up -d
pnpm dev
```

To run one app, use `pnpm --filter @mindflow/web dev`, `pnpm --filter @mindflow/api dev`, or `pnpm --filter @mindflow/worker dev`. Shared packages live under `packages/`.

For a local build that first applies checked-in migrations to the Neon development branch, set `DEV_MIGRATION_DATABASE_URL` in `.env` to its direct connection URL, then run `pnpm build:local`. The migration target must match `DATABASE_URL`'s branch and database; the application URL may use Neon's pooler. `pnpm db:migrate:local` runs the migration step alone. Regular `pnpm build` and `pnpm verify` do not migrate a database.

## Where code goes

Keep production code in `src/` and tests in `tests/` within the app or package that owns the behavior.

| Location | Owns |
| --- | --- |
| `apps/web/src/app` | Browser composition, routes, and the stylesheet entry point |
| `apps/web/src/features/<feature>` | Pages, feature components, feature API calls, and feature styles |
| `apps/web/src/shared` | Browser utilities and styles used by multiple features |
| `apps/api/src/app` and `src/http` | Express composition, shared HTTP middleware, and health endpoints |
| `apps/api/src/modules/<feature>` | Feature routes, controllers, services, repositories, policies, and input schemas |
| `apps/api/src/commands` | Internal commands that reuse API services |
| `apps/worker/src` | Worker bootstrap, environment configuration, and queue definitions |
| `packages/database` | Prisma client, schema, migrations, and database integration tests |
| `packages/validation` and `packages/observability` | Shared environment validation and logging utilities |

In the API, routes wire endpoints and middleware. Controllers validate HTTP input using the module's `validation/` schemas, call services, and translate outcomes to responses. Services own use cases. Repositories own data access and transactions, including authorization checks that must run inside a transaction. Keep feature-specific validation in its feature so changing one API's rules does not affect unrelated consumers.

Put pure and dependency-isolated API tests in `tests/unit`, HTTP tests without live infrastructure in `tests/http`, and PostgreSQL tests in `tests/integration`. Web tests mirror features under `tests/features`, with tests for shared utilities under `tests/unit`. Production builds compile `src/`, and type checks include the test directories.

## Deliver a feature

Run `pnpm verify` for lint, formatting, type checks, tests and builds. CI also runs `pnpm test:coverage` and `pnpm docs:check` separately.

[Copy a Codex prompt](docs/PROMPTS.md) for planning, implementation, review, handoff or release.

Start at [progress](docs/PROGRESS.md). The [roadmap](docs/planning/README.md) links release phases, dependencies and open decisions. The [architecture overview](docs/architecture/OVERVIEW.md) indexes technical decisions.

```mermaid
flowchart TD
  A[Product knowledge and roadmap] --> B[Review module PRD]
  B --> C[Resolve decisions and design]
  C --> D[Plan slices]
  D --> E[Approve next slice]
  E --> F[Implement and test]
  F --> G[Verify]
  G -->|Fail| F
  G -->|Pass| H[Independent review]
  H -->|Changes needed| F
  H -->|Ready| I[PR and approved merge]
  I --> J[Record evidence and progress]
  J -->|Next slice| E
  J -->|Next module| B
```

| Codex skill | Result |
| --- | --- |
| `$write-prd` | Draft or update one module with stable requirement IDs |
| `$grill-module` | Resolve product choices one at a time |
| `$plan-module` | Map requirements and prerequisites to PLAN.md |
| `$plan-slice` | Prepare the next brief for approval |
| `$implement-slice` | Build one approved change and run focused tests |
| `$verify-slice` | Check acceptance cases, run `pnpm verify` and request independent review |
| `$close-slice` | Prepare the PR, then reconcile the plan and progress after merge |

For a small fix start with the failing test. The main agent owns edits. Use `requirements_reader` for a disputed requirement, `architect` for design alternatives, `change_reviewer` for independent review and `security_reviewer` for sensitive changes. Definitions live in `.codex/agents/` and `.agents/skills/`.

## Worked example — authentication from PRD to merge

The example follows [PRD-01](docs/prds/01-authentication/PRD.md) through [S01](docs/prds/01-authentication/slices/S01-database.md). The goal is to make database availability visible through `GET /ready`. Copy one prompt at a time. Replace bracketed values with verified references. Approval prompts authorize real actions.

### 1. Find the starting point

```text
Read docs/PROGRESS.md and the authentication plan. Compare my branch with origin/main, including migrations and readiness tests. Which S01 cases already work? Show the evidence, proposed base SHA and first missing case. Stop before editing.
```

If the target already contains S01, use the closeout prompt in step 6 to reconcile its evidence and select the next eligible slice. If the branches disagree, choose the intended base before proceeding.

### 2. Review the module once

Skip to step 3 when the requirements and [module plan](docs/prds/01-authentication/PLAN.md) are already approved.

```text
$write-prd Review PRD-01 against the product knowledge and latest Q21 and Q15 decisions. Update only supported gaps. Preserve requirement IDs and show me changes to first-release scope.
```

```text
$grill-module Trace registration, failed sign-in and account deletion. Ask me one unresolved question at a time. Delegate conflicting requirements to requirements_reader and cite the latest decision before asking me to decide.
```

```text
$plan-module Reconcile PRD-01 with the seven existing slices. Show prerequisites, partial coverage and deferred work. If session storage conflicts with ADR-003, have architect compare the options and flag the decision for me.
```

### 3. Plan and approve one slice

```text
$plan-slice Update the tracked PRD-01/S01 brief against [base SHA]. Include missing DATABASE_URL, migration on an empty local database, readiness returning 200 or 503, and independent liveness. Keep registration and UI out of scope. Stop for approval.
```

Read the brief and confirm the base before sending the next prompt.

```text
I approve PRD-01/S01 as written against [base SHA]. $implement-slice Record approval, create a dedicated branch, implement the brief and test it using a disposable local database. Preserve unrelated edits. Show me the diff and verification results before publishing.
```

### 4. Verify and review

Use this after a change or to repeat verification in a fresh session.

```text
$verify-slice Check S01 against [base SHA]. Map each case to test evidence and run pnpm verify. Ask change_reviewer to check migration and shutdown behavior and security_reviewer to check secret exposure in logs and readiness errors. Report blockers and untested cases.
```

### 5. Publish and merge

```text
$close-slice Prepare the S01 PR summary with mapped IDs, migration path, configuration changes, rollback considerations and test evidence. Show the complete file list and stop before publishing.
```

```text
I approve publishing S01. Commit the reviewed files, push the feature branch and open a draft PR against main. Return its URL, head SHA and CI status.
```

After reviewing the final diff and green checks, use the exact commit you reviewed.

```text
I approve merging PR #[number] at [head SHA] into main and deleting its feature branch. Confirm the target, head, checks and required reviews. If ready, mark the PR ready, merge and verify the merge. Then remove only the merged feature branch locally and remotely.
```

### 6. Record history and continue

```text
$close-slice Verify PR #[number] merged into main. On a follow-up branch, link the merge and test evidence in PLAN.md, reconcile the S01 brief and docs/PROGRESS.md, and count S01 once. Show the tracking diff and next eligible slice.
```

Review and publish the tracking change through the same PR process. Start a fresh session at step 1 for the next slice.

### When the work takes a detour

**A test or CI check fails**

```text
Reproduce [failing check] at [commit]. Identify the first failure, add a regression case where useful and fix the cause within S01. Rerun the failed check and pnpm verify. Show any remaining blockers.
```

**A reviewer requests changes**

```text
Check each comment on PR #[number] against the S01 brief. Fix confirmed issues, explain disagreements with evidence and rerun affected reviews. Show the revised diff before pushing.
```

**The target branch changed**

```text
Compare the approved base with the latest main. Identify overlapping migrations, decisions and tests. Recommend how to reconcile them and stop before changing history or resolving a scope conflict.
```

**Pause for the day**

```text
Update the active entry in docs/PROGRESS.md with the brief link, branch, base SHA, last check, blocker and next action. Give me a one-sentence handoff.
```

**Resume in a new chat**

```text
Read the active handoff and check it against Git. If the base, approval and scope still agree, continue from the first unfinished case. Otherwise show me the mismatch first.
```
