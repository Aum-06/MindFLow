# AGENTS.md — MindFlow AI

Entry point for AI coding agents. Read this first, then load only the context the task needs.
This file indexes where work lives and links to the single source for each rule. It deliberately does
**not** restate rules — one canonical home per rule is how they stay in sync.

---

## 1. What this repository is

MindFlow AI — an integrated knowledge workspace. Preserve the chain:
**Knowledge Hub → Ingestion → Search/Retrieval → Assistant → Research → Workflows.**
It is not a chatbot, a file store, or a generic automation tool.

A TypeScript pnpm monorepo with three independently deployable apps — `apps/web` (React + Vite),
`apps/api` (Express), `apps/worker` (BullMQ) — plus shared packages under `packages/*`.

**Status:** pre-implementation. A production-grade skeleton exists (web, api, worker,
`@mindflow/observability`, `@mindflow/validation`); no product features are wired up yet. Do not
begin implementation without an approved spec.

## 2. Read order

1. This file.
2. `context/current-feature.md` — what is in flight and the append-only History.
3. The owning requirement: `docs/prds/PRD-NN-*.md`, and its slice spec
   `docs/prds/prd-NN-slices/` when one exists.
4. A task playbook when the task matches one: `.opencode/skills/` (Codex/ChatGPT mirror: `.codex/`).
5. `docs/architecture/*` only when touching structure, data, or infrastructure.

## 3. Authority map — where each rule lives

| Topic | Canonical source |
|---|---|
| Lifecycle, verification gate, git & approvals, background jobs, AI/RAG quality, env & secrets | [`WORKFLOW.md`](./WORKFLOW.md) |
| Language, typing, structure, testing, error-handling conventions | [`context/coding-standards.md`](./context/coding-standards.md) |
| Enforceable app patterns (config, errors, logging, security, health, CI, Docker) | [`docs/architecture/ENGINEERING_STANDARDS.md`](./docs/architecture/ENGINEERING_STANDARDS.md) |
| Technology baseline | [`docs/architecture/TECH_STACK_AND_ENGINEERING.md`](./docs/architecture/TECH_STACK_AND_ENGINEERING.md) |
| Architecture decisions | [`docs/architecture/adr/`](./docs/architecture/adr/) |
| Product intent & requirements | [`docs/product/`](./docs/product/), [`docs/prds/`](./docs/prds/) |
| Open product decisions | [`docs/planning/ASSUMPTIONS_AND_OPEN_QUESTIONS.md`](./docs/planning/ASSUMPTIONS_AND_OPEN_QUESTIONS.md) |
| Collaboration posture; when to ask vs. proceed | [`context/ai-interaction.md`](./context/ai-interaction.md) |
| Task playbooks (skills / agents / commands) | [`.opencode/`](./.opencode/) · Codex/ChatGPT mirror: [`.codex/`](./.codex/) |

If a spec and the implementation disagree, do not silently pick one — surface the discrepancy and ask
which should change (`WORKFLOW.md` §2).

## 4. Non-negotiables (summary only — the canonical rule is in the source above)

1. **Approval is for irreversible, shared, or paid work only.** Get explicit approval before push,
   merge, branch deletion, or anything production/shared/paid. Local commits on your own `feature/*` /
   `fix/*` branch are free once the gate passes. → `WORKFLOW.md` §8.4
2. **Scope every query by workspace; the server is the authorization boundary.** A resource ID is never
   proof of authorization. Workers re-check scope. → `WORKFLOW.md` §3.1, §10
3. **Retried jobs are idempotent.** BullMQ is at-least-once; no duplicate chunks, embeddings, or side
   effects. → `WORKFLOW.md` §10
4. **Retrieved content is untrusted; never fabricate citations.** → `WORKFLOW.md` §11
5. **Never invent product decisions.** Open questions stay open until the user decides.
   → `context/ai-interaction.md`, `docs/planning/ASSUMPTIONS_AND_OPEN_QUESTIONS.md`
6. **Never delete files without clarification** — archive superseded work under `docs/_archive/`.
7. **Product docs stay technology-agnostic**; technical decisions live in `docs/architecture/`.
8. **Keep changes minimal; no scope creep; never mention AI tools in commit messages.**

## 5. Commands

Verify scripts against each `package.json`; do not invent commands. Full reference: `WORKFLOW.md` §13.

| Task | Command |
|---|---|
| Install | `pnpm install` |
| Dev (all) | `pnpm dev` |
| One app | `pnpm --filter @mindflow/web dev` (or `@mindflow/api`, `@mindflow/worker`) |
| **Verify — the gate** | `pnpm verify` |
| Individual gate steps | `pnpm lint` · `pnpm format:check` · `pnpm typecheck` · `pnpm test` · `pnpm build` |
| Docs consistency | `pnpm docs:check` |
| Migrations | `pnpm --filter @mindflow/database prisma migrate dev --name <name>` (never `db push`) |

## 6. Where things live

| Path | Responsibility |
|---|---|
| `docs/product/MINDFLOW_PRODUCT_KNOWLEDGE.md` | **Primary product source of truth.** Do not edit to add requirements without approval. |
| `docs/product/PRODUCT.md` | Consolidated product doc: overview, vision, scope, personas, journeys, roadmap, feature catalog. |
| `docs/_archive/` | Superseded documentation, preserved (never active). |
| `docs/prds/*.md` | Product requirements per module. Technology-agnostic. The implementation contract. |
| `docs/prds/prd-NN-slices/*.md` | Implementation slice specs for a module (index + `Sn-*.md`), loaded into `current-feature.md` when built. Engineering specs, not product PRDs. See `WORKFLOW.md` §5.3. |
| `docs/planning/*.md` | Open questions, module dependencies, risks. |
| `docs/architecture/*.md` | Technology baseline, engineering standards, ADRs. |
| `evals/` | Versioned AI evaluation datasets and prompt-version conventions. See `evals/README.md`. |
| `context/current-feature.md` | The active feature spec, progress, and append-only History. |
| `context/coding-standards.md` | Language, framework, testing, error-handling, quality rules. |
| `context/ai-interaction.md` | Collaboration posture and the when-to-ask rule. |
| `context/research/*.md` | Research prompt templates consumed by the research command. |
| `.opencode/` · `.codex/` | Agent playbooks — skills, agents, commands — for OpenCode and Codex/ChatGPT. |
| `infrastructure/` | Local infra (`docker-compose.yml`), scripts, observability assets. |
| `WORKFLOW.md` | The full engineering workflow (this file's companion). |
