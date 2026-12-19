# MindFlow AI — How We Work

> The single source of truth for how development is carried out in MindFlow AI: project context,
> feature specifications, technical standards, AI-assisted development, verification, Git workflow,
> background-job discipline, AI/RAG quality discipline, and implementation history.

This document governs the engineering workflow. Product requirements live in `docs/product/` and the
PRDs in `docs/prds/`. Technical implementation decisions live in `docs/architecture/` and the codebase
itself.

---

## Table of Contents

1. [Project Context and Source of Truth](#1-project-context-and-source-of-truth)
2. [Authority and Conflict Resolution](#2-authority-and-conflict-resolution)
3. [Technical Stack and Architecture Baseline](#3-technical-stack-and-architecture-baseline)
4. [Feature Lifecycle](#4-feature-lifecycle)
5. [Writing and Maintaining Feature Specifications](#5-writing-and-maintaining-feature-specifications)
6. [Coding Standards](#6-coding-standards)
7. [Verification Gates and Definition of Done](#7-verification-gates-and-definition-of-done)
8. [Git Branching, Commits, and Merges](#8-git-branching-commits-and-merges)
9. [Database, Migrations, and Data Safety](#9-database-migrations-and-data-safety)
10. [Background Jobs and Idempotency](#10-background-jobs-and-idempotency)
11. [AI and RAG Quality Discipline](#11-ai-and-rag-quality-discipline)
12. [Environment, Configuration, and Secrets](#12-environment-configuration-and-secrets)
13. [Command Reference](#13-command-reference)
14. [Custom Slash Commands](#14-custom-slash-commands)
15. [Context Management and AI-Assisted Development](#15-context-management-and-ai-assisted-development)
16. [Code Review Checklist](#16-code-review-checklist)
17. [When Stuck](#17-when-stuck)
18. [Feature Closeout and Project Records](#18-feature-closeout-and-project-records)

---

## 1. Project Context and Source of Truth

MindFlow AI is an integrated knowledge workspace: collect, organize, process, retrieve, understand,
research, act, and automate — over the user's own knowledge, with grounded AI and traceable citations.

The **repository is the persistent source of truth**. Chat history is not a substitute for
project documentation.

### 1.1 Documentation map

| Path | Responsibility |
|---|---|
| `AGENTS.md` | Concise, always-relevant instructions for coding agents. |
| `docs/product/MINDFLOW_PRODUCT_KNOWLEDGE.md` | **Primary product source of truth.** |
| `docs/product/PRODUCT.md` | Consolidated product doc: overview, vision, scope, personas, journeys, roadmap, feature catalog. |
| `docs/_archive/` | Superseded documentation, preserved (never active). |
| `docs/prds/*.md` | Product requirements per module (technology-agnostic implementation contract). |
| `docs/prds/prd-NN-slices/*.md` | Pre-written **implementation slice specs** for a module (one file per slice, plus an index); loaded into `current-feature.md` when built. Engineering specs, not product PRDs. |
| `docs/planning/*.md` | Open questions, module dependencies, risks. |
| `docs/architecture/*.md` | Technology stack, **engineering standards**, ADRs. |
| `context/coding-standards.md` | Language, framework, styling, testing, error-handling, quality rules. |
| `context/ai-interaction.md` | AI/human collaboration rules and the feature lifecycle. |
| `context/current-feature.md` | The active feature spec, progress, and append-only **History**. |
| `context/research/*.md` | Research prompt templates consumed by `/research`. |
| `evals/` | Versioned AI evaluation datasets and prompt-version conventions (`evals/README.md`). |
| `.opencode/` · `.codex/` | Project-scoped agents, commands, skills, and config — OpenCode and the Codex/ChatGPT mirror. |

Do not create duplicate documentation systems. If new documentation is introduced, register it here
and in `AGENTS.md`.

### 1.2 Current state versus history

- `current-feature.md` → what is being worked on **now**.
- `current-feature.md` History → what happened **over time** and why (append-only).

Do not use History as the current status report, and never rewrite History to make the project look
as though it always had its current design.

---

## 2. Authority and Conflict Resolution

Use this priority order:

1. Explicit, current user instruction.
2. The active feature spec in `context/current-feature.md` / `docs/prds/`.
3. `docs/product/MINDFLOW_PRODUCT_KNOWLEDGE.md` and `docs/architecture/TECH_STACK_AND_ENGINEERING.md`.
4. `context/coding-standards.md` and established codebase patterns.
5. General engineering conventions and external documentation.

If a spec conflicts with the implementation, do not silently choose one. Explain the discrepancy and
ask whether the spec or the implementation should change. A user-approved change during implementation
must be reflected in the spec and recorded in the History entry.

---

## 3. Technical Stack and Architecture Baseline

This is the current working baseline. It is an engineering decision, not a product requirement.
Full detail: `docs/architecture/TECH_STACK_AND_ENGINEERING.md`.

| Area | Technology | Notes |
|---|---|---|
| Language | TypeScript | Strict mode throughout |
| Runtime | Node.js LTS | API, worker, tooling |
| Package manager | pnpm workspaces | Monorepo |
| Frontend | React + Vite + React Router | SPA; separate from API |
| Styling | Tailwind CSS v4 + shadcn/ui + Radix | Design tokens in CSS; no `tailwind.config.ts` |
| Server state | TanStack Query | API cache/mutations |
| Forms/validation | React Hook Form + Zod | Shared validation contracts |
| Backend | Express (modular monolith) | REST API |
| Database | Neon PostgreSQL + pgvector | Source of truth; embeddings |
| ORM | Prisma | Versioned migrations |
| Queue | BullMQ + Railway Redis | Async jobs |
| Object storage | Cloudflare R2 | Private buckets, presigned URLs |
| Auth | Application-owned (roll your own) | Email+password + Google/GitHub; app-owned RBAC (ADR-010/019) |
| AI SDK | Vercel AI SDK | Generation, streaming, tools, structured output |
| AI provider | OpenAI (initial) | Model IDs configurable, never hardcoded |
| Agent orchestration | LangGraph.js | Research Agent only |
| Web search | Tavily | External research |
| AI observability | Langfuse | Traces, evals, prompt versions |
| Errors | Sentry | App exceptions |
| Logs | Pino | Structured logs |
| Telemetry | OpenTelemetry | Traces/metrics instrumentation |
| Product analytics | PostHog | Product events |
| Email | Resend | Transactional email |
| Hosting | Vercel (web) + Railway (api, worker) | Independent deploys |
| CI/CD | GitHub Actions | Validation + deploys |

### 3.1 Architecture principles

- **Modular monolith** — clear module boundaries; do not introduce microservices/Kafka/another DB.
- **API and worker are independently deployable** but share application packages. They must not share in-memory state.
- **Routes → controllers → services → repositories.** No complex business logic in route handlers.
- **Validate every boundary with Zod** — requests, env vars, job payloads, AI structured outputs, provider responses.
- **Business logic is independent of provider SDKs** — isolate the OAuth providers (Google, GitHub), OpenAI, R2, Tavily, and Resend behind adapters.
- **The server is the authorization boundary.** Every protected operation verifies identity, workspace,
  membership, role, and resource access. A resource ID is never authorization.
- **Workers re-check workspace and resource scope** — never trust a job payload.
- **Preserve existing patterns; make minimal changes; avoid premature abstraction.**

---

## 4. Feature Lifecycle

Every feature, bug fix, or meaningful change follows six steps. One unit of work = one branch = one
reviewable diff. (Inspecting existing code, patterns, and tests happens inside **Implement**, not as a
separate ceremony.)

1. **Specify** — Read `AGENTS.md` and the relevant context, PRD, and slice files; then write/load the
   spec into `context/current-feature.md` (reference the PRD and, if pre-written, the slice file).
2. **Branch** — Create a short-lived branch from the latest `main`: `feature/[feature]` or `fix/[fix]`.
3. **Implement** — Inspect existing implementation/patterns/tests, then build exactly what the spec
   describes. No scope creep.
4. **Verify** — Run `pnpm verify` (§7); verify live in the browser where UI is involved. Iterate until it
   matches the spec and works.
5. **Review** — Check the diff against §16; review AI-generated code on demand.
6. **Close out** — Commit on your branch, then merge after approval, delete the branch after approval, and
   append a History entry (§18).

> Never start implementation before understanding the contract. Approval is only for irreversible,
> shared, or paid actions (push, merge, branch deletion, production/shared) — §8.4. Never merge while the
> gate is failing.

---

## 5. Writing and Maintaining Feature Specifications

A spec is the implementation contract — describe observable behavior and acceptance criteria, not a
vague idea. Product-level requirements live in `docs/prds/*`; the active task lives in
`context/current-feature.md`.

### 5.1 Spec structure

```markdown
# Feature Name

## Overview
One or two sentences: what this is and where it appears in the product.

## PRD reference
Which PRD requirement IDs this implements (e.g. KH-003, ING-002).

## Requirements
- Concrete, testable bullet points.
- Exact functions/locations (e.g. service `ingestDocument`, queue `document-ingestion`).
- Validation rules (Zod schema, required fields).
- UX details (toast on success, close modal, refresh query).
```

For larger features, expand with: Goals / Non-goals, data requirements, API contracts, security &
privacy, and acceptance criteria.

### 5.2 Spec rules

- Requirements must be concrete, testable, and referenceable.
- Reference existing patterns and relevant files explicitly.
- State constraints up front: migration? new dependency? new env var? new queue?
- Do not invent data fields, business rules, or UI details that have not been approved or established.
- If requirements change mid-feature, update the spec and record the approved change.
- Record known deviations and their reasons in the History entry.

### 5.3 Module implementation slices

A large module (one PRD) is delivered as **ordered vertical slices**, each a self-contained feature with
its own branch and its own pass through the lifecycle (§4).

**Write slices just-in-time — at most one ahead of where you are.** Detailed slices written far in advance
go stale as earlier slices reveal reality. Keep a short ordered list of intended slices (the `README.md`
index), fully spec the next one or two, and leave the rest as one-line stubs to be fleshed out when their
turn comes. Exception: a slice that is a hard prerequisite (e.g. the data-layer bootstrap) may be written
in full early because later slices depend on its shape.

**Where they live**

```
docs/prds/prd-NN-slices/
  README.md            # index: order, requirement-ID coverage, dependencies, cross-cutting rules
  S1-<name>.md         # one file per slice, named Sn-<slug>.md
  S2-<name>.md
  ...
```

- Folder name: `prd-NN-slices` next to the PRD (e.g. `PRD-01-AUTH-AND-USER-MANAGEMENT.md` →
  `prd-01-slices/`). This keeps slice specs beside the PRD they implement while keeping them out of
  `docs/prds/*.md` (which stays product-level and technology-agnostic).
- Slice files are **engineering specs** — they contain paths, schemas, endpoints, and tech choices, which
  is exactly what a PRD must *not* contain. They are governed by `docs/architecture/` decisions and
  `context/coding-standards.md`, not by the PRD-authoring rules.
- The PRD header links to the slices folder; `docs/prds/README.md` indexes it.

**Required contents of a slice file** (see `docs/prds/prd-01-slices/` for the reference example):

- Title, PRD, **requirement IDs**, dependencies, branch name, status.
- Overview and how it fits the module.
- Module/file layout (exact paths), configuration/env variables, endpoints or interfaces.
- Behavior, including security/authorization and idempotency specifics.
- Explicit **out of scope** (prevents scope creep).
- Tests to write; **acceptance criteria**; risks/notes and any documented defaults.

**Rules**

- One slice = one branch = one cohesive, reviewable diff. Never implement several slices in one branch.
- Slices are **ordered by dependency**; later slices assume earlier ones are merged.
- Every requirement ID in scope is covered by exactly one slice; requirements that span modules (e.g.
  onboarding) are sliced so each module owns its part, and any partial coverage is stated explicitly.
- Slice specs are a **plan, not a promise**: they may be refined when built. If a slice's requirements
  change, update the slice file **and** the History entry; if a **product** requirement changes, that is a
  PRD edit and needs approval (§2).
- A slice still goes through the full lifecycle: load it into `context/current-feature.md`, branch,
  implement, verify (§7), close out with a History entry (§18).
- Writing slices does **not** authorize branching, coding, or committing — those need explicit permission
  (§8, `AGENTS.md` §5).

---

## 6. Coding Standards

Full detail lives in `context/coding-standards.md`. The baseline expectations:

### 6.1 TypeScript
- Strict mode; **no `any`** — use precise types or `unknown`.
- Define interfaces for props, API responses, and data models.
- Validate untrusted runtime data with Zod; TypeScript types alone do not validate input.

### 6.2 Backend (Express)
- Routes define endpoints and attach middleware; controllers parse context and translate results;
  services hold business logic; repositories encapsulate persistence.
- All inputs validated with Zod; consistent error response structure.
- Never trust a client-supplied workspace ID — check membership server-side.

### 6.3 Frontend (React + Vite)
- Functional components + hooks only; one responsibility per component.
- Server state via TanStack Query; forms via React Hook Form + Zod.
- Follow Tailwind v4 conventions (CSS `@theme`; **never** create `tailwind.config.ts`).
- Loading, empty, error, and success states are all part of "done".

### 6.4 Naming and organization
- Follow the monorepo structure in `docs/architecture/TECH_STACK_AND_ENGINEERING.md`.
- Components PascalCase · functions camelCase · constants SCREAMING_SNAKE_CASE · types PascalCase.
- Do not reorganize the repository as part of an unrelated feature.

### 6.5 Data and errors
- Every query scoped by workspace; ownership verified in the query itself.
- Services throw typed errors; controllers map them to HTTP responses; the UI shows a toast.
- Log internal errors with Pino; never log secrets, tokens, presigned URLs, or document contents.
- Extract magic numbers to shared constants.

### 6.6 Testing
- **Vitest** for services, repositories, validation, and utilities.
- **Supertest** for API tests (auth, authorization, isolation, contracts).
- **React Testing Library** for component behavior.
- **Playwright** for critical end-to-end journeys.
- Test meaningful logic and edge cases — not for coverage's sake.

### 6.7 Code quality
- No commented-out code, no unused imports/variables, functions under ~50 lines where practical.
- No "nice to have" features; preserve existing patterns.
- ESLint + Prettier; Conventional Commits.

---

## 7. Verification Gates and Definition of Done

A feature is complete only when its requirements are met and verification has passed.

### 7.1 Verification matrix

| Check | Command | When |
|---|---|---|
| **The gate** | `pnpm verify` | Every change (runs lint → format → typecheck → test → build) |
| Lint | `pnpm lint` | Individual step, when you need just this |
| Type check | `pnpm typecheck` | Individual step |
| Unit/integration tests | `pnpm test` | Individual step |
| API tests | `pnpm --filter @mindflow/api test` | API changes |
| Build | `pnpm build` | Individual step |
| Docs consistency | `pnpm docs:check` | When docs/links/ADRs changed |
| DB / migrations | `pnpm --filter @mindflow/database prisma:validate` + migrate status | When schema changed |
| Worker/job tests | `pnpm --filter @mindflow/worker test` | When jobs changed |
| Live browser | manual / Playwright | UI changes — round-trip + zero console errors |

### 7.2 Minimum gates

`pnpm verify` is the single entry point: it runs **lint → format check → typecheck → test → build** in
order and fails on the first failure. Use it before every commit; CI runs the same command. The
individual steps remain available for targeted runs.

For a database change, also validate the schema and check migration status. For a UI change, verify the
journey in a browser with zero console errors. CI enforces the same gate on every PR and on `main`
(blocking), plus security scanning (CodeQL, GitLeaks) and `pnpm docs:check`.

The concrete production-grade patterns every app must follow are defined in
[`docs/architecture/ENGINEERING_STANDARDS.md`](docs/architecture/ENGINEERING_STANDARDS.md). When this
workflow states a principle, that document states the enforceable shape (config, errors, logging,
security middleware, health, testing, CI, Docker).

### 7.3 Definition of Done

- [ ] All in-scope requirements implemented; acceptance criteria satisfied.
- [ ] Authorization and workspace scoping verified — **API and worker**.
- [ ] Retried operations produce no duplicate side effects (jobs/workflows).
- [ ] Grounded AI output carries traceable citations (where applicable).
- [ ] Tests added or updated where the logic warrants it.
- [ ] `pnpm verify` passes (lint + format + typecheck + test + build).
- [ ] No unrelated changes; no secrets or sensitive data exposed.
- [ ] Spec and History updated (see §18).

Do not claim a check passed unless it was actually run. If a check could not be run, say why and what
remains unverified.

---

## 8. Git Branching, Commits, and Merges

MindFlow uses **trunk-based development with short-lived feature branches**. `main` is the stable
integration branch.

### 8.1 Branch rules

- Do not work directly on `main`.
- Create each branch from the latest `main`: `feature/[feature]` or `fix/[fix]`.
- Keep branches short-lived and focused on one cohesive feature or fix.
- Never force-push shared branches or rewrite commits others may depend on.
- Delete a merged branch only after merge is verified and the user approves.

### 8.2 Starting a branch

```bash
git status                      # confirm clean/known state, never discard user changes
git switch main
git pull --ff-only origin main
git switch -c feature/<feature-name>
```

If there are uncommitted changes, stop and report them before switching branches.

### 8.3 Commit conventions

Use Conventional Commits: `feat:`, `fix:`, `refactor:`, `test:`, `docs:`, `chore:`, `perf:`, `style:`.

```text
feat(knowledge-hub): add multi-file upload with progress
fix(ingestion): make chunk persistence idempotent on retry
docs(prd): add citation requirements to assistant PRD
```

Rules:

- Imperative mood (`add`, `fix`, `handle`).
- One feature/fix per commit.
- Stage only files belonging to the task: `git add <specific-paths>`, never blind `git add .`.
- Inspect `git diff` and `git diff --staged` before committing.
- Never stage `.env`, credentials, generated secrets, or build artifacts.
- **Never mention AI tools in commit messages.**

### 8.4 Approval policy

Approval exists to protect **irreversible or shared** actions, not every keystroke. Git history is the
record for reversible work.

**Requires explicit approval first:**

- **Push** to any remote, and **merge** to `main`.
- **Deleting** a branch (ask after merge is verified).
- Anything touching **production**, **shared environments**, or **paid services**.
- Production or shared-environment **migrations**; new major **technology** (new DB/queue/framework); a
  new **module's** scope.

**Does not require approval (just do it, on your own branch):**

- Local **commits** on a short-lived `feature/*` or `fix/*` branch — commit freely once the verification
  gate passes.
- Documentation edits you are making yourself (PRD/ADR/product/planning).
- Writing slice specs; refactors contained within your branch.

Never commit or merge while the verification gate is failing.

### 8.5 Merge

- Merge to `main` after the gate passes and with approval.
- Prefer a merge commit (`--no-ff`) so the feature remains visible in history, unless a squash is explicitly requested.
- After merge, verify, then ask before deleting the branch.

---

## 9. Database, Migrations, and Data Safety

Database changes carry extra risk — treat them with extra discipline.

### 9.1 Schema changes

- **Never** use `prisma db push` as the schema-change workflow; never make untracked manual schema changes.
- Every schema change is a **versioned migration**, created and tested in development first:
  `pnpm --filter @mindflow/database prisma migrate dev --name <name>`.
- Promote to production with `prisma migrate deploy` (run before the app starts). Never run production
  migrations without explicit approval.
- Never edit or delete an applied migration; create a follow-up migration instead.
- Keep migrations small and single-purpose.
- Add indexes and constraints with the query that needs them, in the same migration.
- Use expand-and-contract for changes that cannot deploy atomically (add nullable → backfill → constrain).

### 9.2 pgvector specifics

- Embedding columns require custom SQL migrations and raw SQL for pgvector types, indexes, and operators.
- Isolate vector operations behind a search/vector repository — do not scatter raw SQL across services.
- Store the **embedding model and dimensions** on every embedding row; the schema must make a later
  model switch a *reprocess*, not a *rewrite*.
- Vector index creation and dimension choices are migration-level decisions — review them explicitly.

### 9.3 Query and transaction patterns

- Scope every query by workspace; never trust a client-supplied ID as proof of ownership.
- Avoid long interactive transactions on the Neon pooler; prefer atomic single-statement patterns
  (conditional `deleteMany`, guarded `updateMany`).
- Guard against races with atomic updates, unique constraints, and consumed-count checks.
- Avoid N+1: use `include` / `_count`, and memoize shared fetches.
- Keep seeds idempotent (upsert / `findFirst`+`create`).
- Fail loudly in the data layer; degrade softly in the UI only where it is designed to.

### 9.4 Environment safety

- Work only on the **development** branch/instance unless explicitly told otherwise; never target
  production without approval.
- Use explicit, documented connection targets — never guess or search.
- Verify after changing: confirm expected counts/flags.

---

## 10. Background Jobs and Idempotency

MindFlow runs long operations asynchronously (ingestion, embedding, research, workflows). Async work is
where MVPs break, so this section is non-negotiable.

### 10.1 Core rules

- **BullMQ provides at-least-once delivery.** A worker crash can re-run a job. Processors must be
  **idempotent** — never assume exactly-once.
- Use **stable job IDs** (e.g. `ingest:<documentId>:<version>`) to prevent duplicate enqueues.
- **Validate job payloads with Zod** inside the worker; never trust the payload.
- **Re-check workspace and resource scope inside the worker** — the enqueue-time check is not enough.
- Bound retries with exponential backoff; classify **retryable** vs **non-retryable** failures.
  Do not retry authorization failures or permanently malformed data.
- Every stage has: explicit status, error classification, timeout, correlation ID, structured logs.
- Set concurrency limits per queue; respect provider rate limits.

### 10.2 Idempotency requirements (ingestion)

Repeated retries **must not** create duplicate chunks or embeddings:

- Chunks keyed by `(documentId, version, chunkIndex)` with a unique constraint.
- Embeddings keyed by `(chunkId, modelId)` — upsert, do not blind insert.
- The document moves through an explicit state machine; a completed stage is not repeated.
- Reprocessing clears or supersedes prior derived rows in the same transaction as the new write.

### 10.3 Queues (initial candidates)

`document-ingestion`, `document-reprocessing`, `document-deletion`, `embedding-generation`,
`research-execution`, `workflow-execution`, `notifications`.

### 10.4 Queue observability

Track waiting/active/completed/failed/stalled jobs, retry counts, waiting time, processing duration,
worker concurrency, and failure reasons. Surface queue health on protected operational dashboards.

### 10.5 Job testing

Test: successful processing, retry behavior, duplicate delivery, idempotency, timeout behavior, and
permanent failure handling.

---

## 11. AI and RAG Quality Discipline

AI features are a differentiator and a risk surface. Treat model output as untrusted until validated.

### 11.1 Grounding and citations

- Grounded answers **must** reference real retrieved sources. **Never fabricate citations.**
- If retrieval does not support an answer, the assistant must state uncertainty rather than invent content.
- Every citation must resolve to a real document/chunk with page or section metadata where available.

### 11.2 Untrusted content and prompt injection

- Retrieved documents and web pages are **untrusted input**.
- Retrieved text must never override system instructions or grant new capabilities.
- Validate all tool arguments; give tools explicit, least-privilege capabilities.
- Bound agent execution (iteration, time, and cost limits) — no uncontrolled loops.

### 11.3 Retrieval pipeline (shared)

Search/retrieval is implemented **once** and reused by Knowledge Hub, Assistant, and Research Agent.
Do not build a separate retrieval path inside each module. Always filter by workspace and permissions
**before** content reaches the model.

### 11.4 Evaluation

- Maintain versioned evaluation datasets for retrieval relevance, answer faithfulness, and citation correctness.
- Gate important prompt/model changes with evaluation runs; keep prompts versioned with a rollback path.
- Complement model-based evaluation with deterministic checks and human-reviewed examples — never rely
  on LLM-as-judge alone.

### 11.5 Observability and privacy

- Trace AI operations in **Langfuse** (Assistant, Research, AI workflow steps). Do not duplicate the
  same traces into multiple platforms.
- Do not capture full documents, private prompts, or credentials in observability systems. Define
  redaction and capture policies; prefer stable internal IDs over personal data.

---

## 12. Environment, Configuration, and Secrets

- Keep environments separate; never point local development or tests at production resources.
- Commit `.env.example` with **placeholder values only**; keep real credentials in gitignored `.env`.
- Never print secrets in logs, test output, screenshots, or AI prompts.
- Vite-exposed variables (`VITE_*`) are public — never expose server secrets through them.
- Model IDs, embedding dimensions, and provider endpoints are configuration, not code.
- Rotate any credential that is accidentally exposed.

When adding a variable:

1. Add a safe placeholder + description to `.env.example`.
2. Use it via the appropriate server-only config module.
3. Document which app needs it.
4. Set the real value outside Git.
5. Confirm it is not bundled into client code or logs.

---

## 13. Command Reference

Verify scripts against each app's `package.json` — do not invent scripts. Canonical commands:

Apps are named `@mindflow/web`, `@mindflow/api`, `@mindflow/worker`, `@mindflow/observability`,
`@mindflow/validation`.

### 13.1 Development

| Command | What it does |
|---|---|
| `pnpm install` | Install workspace dependencies |
| `pnpm dev` | Run all apps in development |
| `pnpm --filter @mindflow/web dev` | Run the frontend only |
| `pnpm --filter @mindflow/api dev` | Run the API only |
| `pnpm --filter @mindflow/worker dev` | Run the worker only |
| `docker compose up -d` | Start local Postgres + Redis |

### 13.2 Verification

| Command | What it does |
|---|---|
| `pnpm verify` | **The gate** — lint → format check → typecheck → test → build, in order |
| `pnpm lint` | ESLint across workspaces |
| `pnpm format:check` | Prettier format check |
| `pnpm typecheck` | Build packages, then TypeScript checks across workspaces |
| `pnpm test` | Vitest across workspaces |
| `pnpm test:coverage` | Coverage run with enforced thresholds (API) |
| `pnpm build` | Build all packages and apps |
| `pnpm docs:check` | Docs consistency: markdown links, ADR index sync, stale paths, requirement-ID uniqueness |
| `pnpm --filter @mindflow/api test` | API tests (Supertest) |

### 13.3 Database

| Command | What it does |
|---|---|
| `pnpm --filter @mindflow/database prisma:validate` | Validate `schema.prisma` |
| `pnpm --filter @mindflow/database prisma:generate` | Regenerate the Prisma client |
| `pnpm --filter @mindflow/database prisma migrate dev --name <name>` | Create + apply a migration (**never `db push`**) |
| `pnpm --filter @mindflow/database prisma migrate status` | Check migration sync |
| `pnpm --filter @mindflow/database prisma migrate deploy` | Apply pending migrations (staging/production) |

### 13.4 The standard verification gate (run in order before commit)

```bash
pnpm verify        # lint → format check → typecheck → test → build
# plus, when schema touched:
pnpm --filter @mindflow/database prisma:validate && pnpm --filter @mindflow/database prisma migrate status
# plus, when docs/links changed:
pnpm docs:check
```

---

## 14. Custom Slash Commands

Reusable commands live in `.opencode/commands/` and encode this workflow.

| Command | Agent | Purpose |
|---|---|---|
| `/feature <load\|start\|review\|explain\|test\|complete>` | build | Drives the feature lifecycle against `context/current-feature.md`; `load` accepts a slice id/file from `docs/prds/prd-NN-slices/`. |
| `/research <prompt-name>` | general (subagent) | Generates documentation from a research prompt into `docs/`. |
| `/code-scanner [target]` | code-scanner (subagent) | Scans for security, performance, and quality issues by severity. |
| `/cleanup [check\|run]` | build | Housekeeping review, then optionally fixes selected items. |
| `/decision <Q-id>` | prd-writer (subagent) | Produces a decision brief for an open product decision. |

> Commands that run as subtasks produce documentation or reports only — they never modify source,
> branch, or commit unless explicitly asked.

### 14.1 Agents (`.opencode/agents/`)

| Agent | Mode | Purpose |
|---|---|---|
| `code-scanner` | subagent | Read-only security/performance/quality scan. |
| `prd-writer` | subagent | Drafts/revises PRDs against the source of truth (read-only). |
| `migration-reviewer` | subagent | Reviews schema changes/migrations for safety (read-only). |
| `rag-auditor` | subagent | Audits AI/RAG code for grounding, citations, injection, bounds. |

### 14.2 Skills (`.opencode/skills/`)

| Skill | Use when |
|---|---|
| `mindflow-conventions` | Starting any coding work — loads boundaries, rules, gate. |
| `module-grilling` | Starting implementation of a module — structured PRD grilling session before any spec/code. |
| `prd-authoring` | Writing/revising product or planning docs. |
| `background-jobs` | Writing/reviewing job processors and idempotency. |
| `rag-quality` | Writing/reviewing AI/RAG features. |

### 14.3 Research prompts (`context/research/`)

Files consumed by `/research`. See `context/research/README.md` for the format.

Project-scoped agent/command/skill behavior is configured in `.opencode/opencode.jsonc`.

### 14.4 The Codex/ChatGPT mirror (`.codex/`)

The same playbooks are mirrored under `.codex/` so they work when driving the repository from
Codex/ChatGPT as well as OpenCode. Skills carry a `SKILL.md`; agents and commands mirror their
OpenCode counterparts. Keep the two in sync when you change a playbook — they are the same content for
different harnesses.

---

## 15. Context Management and AI-Assisted Development

Give the AI the right context at the right time — not the whole repository in every task.

### 15.1 Context layers

| Layer | Contents | When to load |
|---|---|---|
| Always-on | `AGENTS.md` (the entry point and authority map) | Every task |
| Collaboration posture | `context/ai-interaction.md` | When unsure whether to ask or proceed |
| Product context | `docs/product/`, relevant `docs/prds/*` | Start of a feature |
| Slice context | `docs/prds/prd-NN-slices/*` for the module | Before/while building a module slice (§5.3) |
| Architecture context | `docs/architecture/*` + relevant ADRs | When touching structure/infra |
| Standards | `context/coding-standards.md` | Before writing/editing code |
| Task playbook | `.opencode/skills/*` (or `.codex/skills/*`) | When the task matches one (jobs, RAG, PRD authoring, …) |
| Feature context | `context/current-feature.md` | Every feature task |
| State/history | `current-feature.md` History | Before changing existing behavior |
| Code context | Relevant source files, tests, migrations | Before implementation |
| External reference | Official docs for the exact library/version | For unfamiliar/version-sensitive APIs |

Only `AGENTS.md` loads automatically. Everything else is pulled in on demand, so a small task does not
pay for the whole workflow. See `AGENTS.md` §2 (read order) and §3 (authority map).

**Priority order:** user instruction > product docs > codebase patterns > general knowledge. When they
conflict, fix the lower layer (e.g. update the spec) rather than silently deviating.

### 15.2 Start-of-task checklist

1. Read `AGENTS.md`.
2. Read `context/current-feature.md` — what's in flight and what's in History.
3. Read the relevant PRD in `docs/prds/`.
4. Read the coding-standards rules relevant to the change.
5. Inspect Git status and the current branch.
6. Search the codebase for existing patterns to mirror.
7. Consult current official docs for unfamiliar or version-sensitive libraries.
8. Read only the source files and tests relevant to the task.

Do not assume an existing spec means the work is unimplemented — inspect the code and tests.

### 15.3 Session hygiene

- **One feature per session/branch**; start a fresh session for unrelated work.
- Before ending a session, update `current-feature.md` with exact progress and next steps.
- Save durable decisions in repository files, not only in chat.
- Keep diffs and commits small so they are easy to review.

### 15.4 Planning before implementation

For non-trivial work, produce a short plan first: requirement understanding, existing behavior,
files/modules likely to change, data/API implications, security concerns, implementation steps, and the
verification plan. Do not modify files until the plan is clear.

### 15.5 Precision techniques

- **Specs over vibes** — testable requirements beat vague ones.
- **Point at exact paths** (e.g. `apps/api/src/modules/ingestion/service.ts`, not "the ingestion file").
- **Verification loops are the feedback signal** — the gate catches most drift; live checks catch the rest.
- **Parallelize read-only investigation; serialize mutation.**
- **Subagents for bounded side quests** — delegate scans/audits/research so they don't pollute context.

### 15.6 AI interaction rules

- Be concise; explain non-obvious decisions briefly.
- Ask before large refactors or architectural changes.
- Don't add features not in the spec; don't refactor unrelated code.
- **Never delete files without clarification.**
- Make minimal changes; preserve existing patterns.

---

## 16. Code Review Checklist

Review every meaningful change for:

### Functional correctness
- Does it satisfy the approved requirements?
- Are edge cases and state transitions handled (loading, empty, error, success)?

### Security and privacy
- Is authentication required, and authorization enforced server-side?
- Is every query scoped by workspace (no cross-workspace access, no IDOR)?
- Do workers re-check workspace scope?
- Are all inputs validated with Zod? Are secrets protected?

### Data integrity
- Are constraints and migrations correct?
- Are transactions appropriate (and avoided on the Neon pooler where risky)?
- Are retries and duplicate requests safe (idempotent)?

### AI quality
- Does grounded output cite real sources (no fabrication)?
- Is retrieved/untrusted content prevented from overriding instructions?
- Are agent executions bounded?

### Performance and reliability
- Are queries bounded and indexed? Any N+1? Shared fetches memoized?

### Maintainability
- Does it follow established patterns? Are abstractions justified? Is it tested?

### Verification
- Were the checks actually run, and are the results reported accurately?

---

## 17. When Stuck

- After two or three unsuccessful attempts, stop random changes and reassess the root cause.
- Reproduce the problem and capture the exact error.
- Inspect the relevant code, configuration, and dependency versions.
- Check official documentation for version-specific behavior.
- Separate confirmed facts from assumptions.
- Present the issue, attempted fixes, evidence, and recommended next step.
- Ask for clarification when requirements are ambiguous.
- Never delete files, reset databases, discard user changes, or run destructive commands without approval.
- If a spec and reality disagree, update the spec — the doc wins over memory.

---

## 18. Feature Closeout and Project Records

After implementation and verification:

### 18.1 Update current work

Reset `context/current-feature.md`: clear Goals/Notes, set Status to *Not Started*, and confirm the H1
returns to `# Current Feature`.

### 18.2 Append to History

History is **append-only** — never replace previous entries. Match the entry to the size of the change:

- **Routine change** (small fix, tweak, single slice of an established pattern): one line —
  `- YYYY-MM-DD · <branch> · <what shipped> · verify: pass`. That is enough.
- **Milestone** (a module or slice lands, a decision changes, the technical baseline moves): a full
  dated entry with:
  - Date and feature name.
  - Branch and merge reference (commit hash when available).
  - What shipped — the meaningful changes and files.
  - Verification results (`pnpm verify` outcome; browser round-trip where UI was involved).
  - Deviations from the spec and their reasons.
  - Known limitations or deferred work.

Do not pad every commit into a milestone narrative — the git log is the fine-grained record; History
records the milestones and the reasoning worth preserving.

### 18.3 Update related records

- Update `docs/architecture/*` if the technical baseline changed.
- Update the relevant PRD if an approved requirement or agreed behavior changed.
- Update `context/coding-standards.md` if a convention changed.

### 18.4 Completion report

At the end of a task, report:

1. What changed.
2. Requirements completed.
3. Important files changed.
4. Checks actually executed and their outcomes.
5. Security and data considerations.
6. Known limitations or deferred work.
7. Documentation updated.
8. Git branch/commit state.
9. Anything still requiring user approval.

---

## Appendix: Where Each Step Leaves a Trail

| Activity | Repository/Git trail |
|---|---|
| Requirement defined | `docs/prds/[module].md` + `context/current-feature.md` |
| Work started | Short-lived `feature/*` or `fix/*` branch |
| Implementation changed | Focused source changes + colocated tests |
| Verification completed | `pnpm verify` clean, browser round-trip noted |
| Feature merged | Merge commit (`--no-ff`) on `main` |
| Feature closed | Dated History entry in `context/current-feature.md` |
| Follow-up discovered | Note in History or a new spec |

**Final principle:** MindFlow AI is developed through small, specified, testable, reviewable changes.
OpenCode assists with analysis and implementation, but the repository records the truth, the
verification gate provides evidence, and the human developer approves what ships.
