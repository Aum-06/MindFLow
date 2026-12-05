# MindFlow AI

An integrated knowledge workspace: collect, organize, process, retrieve, understand, research, act, and
automate — over your own knowledge, with grounded AI and traceable citations.

**Status:** Pre-implementation skeleton. An empty React frontend, Express API, and BullMQ worker exist;
no product features are wired up yet.

> Source of truth for how we work: [`WORKFLOW.md`](./WORKFLOW.md) and [`AGENTS.md`](./AGENTS.md).
> Product intent: [`docs/product/MINDFLOW_PRODUCT_KNOWLEDGE.md`](./docs/product/MINDFLOW_PRODUCT_KNOWLEDGE.md).
> Technical baseline: [`docs/architecture/TECH_STACK_AND_ENGINEERING.md`](./docs/architecture/TECH_STACK_AND_ENGINEERING.md).

## Structure

```
apps/
  web/       React + Vite + Tailwind v4 frontend        (@mindflow/web)
  api/       Express REST API (modular monolith)        (@mindflow/api)
  worker/    BullMQ background worker                   (@mindflow/worker)
packages/
  database/  Prisma schema + client (not yet created)
  shared/    Shared domain types/utilities (not yet created)
  validation/ Shared Zod schemas (not yet created)
  ai/        AI adapters, prompts, RAG (not yet created)
  observability/ (not yet created)
  config/    (not yet created)
docs/        Product, PRDs, planning, architecture
context/     Coding standards, AI interaction, current feature, research prompts
.opencode/   Project agents, commands, skills, config
```

## Requirements

- Node.js >= 22.12.0
- pnpm 9

## Getting started

```bash
pnpm install
cp .env.example .env          # fill in real values locally (never commit .env)
docker compose up -d          # local PostgreSQL (pgvector) + Redis
pnpm dev                      # run web, api, and worker
```

Run an individual app:

```bash
pnpm --filter @mindflow/web dev
pnpm --filter @mindflow/api dev
pnpm --filter @mindflow/worker dev
```

## Verification gate (run before any commit)

```bash
pnpm lint
pnpm typecheck
pnpm test
pnpm build
```

See [`WORKFLOW.md`](./WORKFLOW.md) §7 for the full gate and Definition of Done.

## Packages not yet created

`packages/database`, `packages/shared`, `packages/validation`, `packages/ai`, `packages/observability`,
and `packages/config` are empty placeholders. Per the architecture, create a package only when there is a
real shared responsibility — do not fill them speculatively.
