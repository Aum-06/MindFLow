---
name: MindFlow Conventions
description: Use when starting any MindFlow AI coding work in this repository — loads the source-of-truth map, module boundaries, verification gate, and non-negotiable rules before editing code.
---

# MindFlow AI — Repository Conventions

Load this before implementation work in this repo. It is an **index**, not a second copy of the rules:
each rule has one canonical home, and this skill points to it.

## 1. Read these first (in order)

1. `AGENTS.md` — the entry point and the authority map (where each rule lives).
2. `context/current-feature.md` — what is in flight and the append-only History.
3. The relevant `docs/prds/PRD-xx.md` — the implementation contract for the module.
4. The module's **slice spec** in `docs/prds/prd-NN-slices/` (`README.md` index + `Sn-*.md`).
5. `context/coding-standards.md` for the change in question; `WORKFLOW.md` for the process.

## 2. The chain to preserve

**Knowledge Hub → Ingestion → Search/Retrieval → Assistant → Research → Workflows.**
MindFlow is not a chatbot, a file store, or a generic automation tool. Do not collapse this structure.
Full module boundaries: `AGENTS.md` §1 and `docs/prds/README.md` §5.

## 3. Non-negotiable rules

The canonical list is `AGENTS.md` §4, with each rule's source. In brief: approval only for
irreversible/shared/paid actions (`WORKFLOW.md` §8.4); workspace scope everywhere (`WORKFLOW.md` §3.1);
idempotent jobs (§10); untrusted retrieval, real citations (§11); never invent product decisions
(`context/ai-interaction.md`); never delete files without clarification; product docs stay
technology-agnostic; one slice = one branch = one reviewable diff.

## 4. Verification gate (before any commit)

```bash
pnpm verify        # lint → format check → typecheck → test → build
# when the schema changed:
pnpm --filter @mindflow/database prisma:validate && pnpm --filter @mindflow/database prisma migrate status
```

Never claim a check passed unless it actually ran (`WORKFLOW.md` §7). Never merge while the gate is
failing. For UI work, add a live browser round-trip with zero console errors.

## 5. Where things live

`AGENTS.md` §6 is the full map. Requirements: `docs/prds/` · Slice specs: `docs/prds/prd-NN-slices/` ·
Planning: `docs/planning/` · Technical: `docs/architecture/` · Superseded: `docs/_archive/` ·
Standards: `context/coding-standards.md` · Workflow: `WORKFLOW.md` · Evals: `evals/`.
