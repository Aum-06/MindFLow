---
description: Drive the MindFlow feature/slice lifecycle (load/start/review/explain/test/complete)
---

You are running a MindFlow AI **feature-lifecycle** action. The process is `WORKFLOW.md` (read §4 lifecycle,
§5.3 slices, §7 gate, §8.4 approval, §18 closeout); the active task lives in `context/current-feature.md`.
**Read both before acting.** Also load the `mindflow-conventions` skill on `start`.

The lifecycle is six steps: **Specify → Branch → Implement → Verify → Review → Close out**. **Verify** runs
`pnpm verify` (lint → format → typecheck → test → build).

Requested action: **$1**
Additional input: **$ARGUMENTS**

Ask which slice/feature is meant and confirm its **requirement IDs** and **PRD** before writing anything.

---

## How work is organized now (context for every action)

- A large module (one PRD) is delivered as **ordered slices** in `docs/prds/prd-NN-slices/` (index
  `README.md` + `Sn-<slug>.md`). Slices are **engineering specs** (paths, schemas, endpoints, tech) —
  not product PRDs.
- **Just-in-time:** only the next slice or two are fully specced; later ones are **stubs** (`Status: Stub`).
  A stub must be **expanded before building** — never implement from a stub.
- **One slice = one branch = one reviewable diff.** Never implement several slices in one branch.
- Product context is consolidated in `docs/product/PRODUCT.md`; the source of truth stays
  `docs/product/MINDFLOW_PRODUCT_KNOWLEDGE.md`. Open decisions: `docs/planning/ASSUMPTIONS_AND_OPEN_QUESTIONS.md`.

---

## Actions

### `load <slice|PRD-NN|requirement-ids|free text>`
Populate `context/current-feature.md` — the spec for the next unit of work.

1. **Resolve the input:**
   - A slice id/file (e.g. `S1`, `slices S1`, `prd-01-slices/S1-...md`) → read that slice file.
   - A PRD id (e.g. `PRD-04`) → read `docs/prds/PRD-04-*.md`; if that module has a slices folder, read its
     `README.md` and pick the earliest unbuilt slice.
   - Requirement IDs (e.g. `AUTH-021`) → find the owning PRD/slice.
   - Free text → use it as the goal, but still locate the owning PRD/requirement IDs.
2. **Read** the slice/PRD, the relevant `docs/product/PRODUCT.md` section, related ADRs, and the
   coding standards that apply.
3. **If the target is a stub or does not exist:** offer to **expand it into a full slice spec** first
   (see "Expanding a stub" below) — do not silently build from a stub.
4. **Write** into `context/current-feature.md`: **Goals**, the **requirement IDs**, the **PRD/slice
   reference**, scope/non-goals, and **Notes** (dependencies, migration? new env var? new dependency? new
   queue?). Set **Status: Not Started**. Do not invent requirements or product decisions.
5. Report the loaded goal, IDs, and the branch name you propose (`feature/<prd>-<slug>`).

### `start`
Begin implementation.

1. Confirm Goals are populated and the slice is **full** (not a stub).
2. Check `git status` — never discard uncommitted user work; if the tree is dirty, report it and confirm how
   to proceed. Branch from the latest `main`: `feature/<prd>-<slug>` (report if you cannot).
3. Set **Status: In Progress**.
4. Implement goal by goal, exactly as specced — no scope creep. Follow existing patterns
   (`WORKFLOW.md` §3.1, `context/coding-standards.md`): routes → controllers → services → repositories;
   Zod at every boundary; server-side authorization; workspace scoping in API **and** worker; idempotent jobs.
5. Run the verification gate as you go (`WORKFLOW.md` §7): `lint + format:check + typecheck + test + build`;
   add `prisma:validate` + `migrate status` for schema changes; live browser round-trip for UI.
6. Do **not** commit to `main`. Local commits on the feature branch are fine once the gate passes (§8.4) —
   but **ask before pushing or merging**.

### `test`
Focus on tests for the current slice.

1. Identify new/changed services, repositories, schemas, and utilities.
2. Add **Vitest** tests for meaningful logic and edge cases (colocate `*.test.ts`); **Supertest** for API
   auth/authorization/isolation/contracts; **RTL** for components; job-idempotency + retry tests where jobs
   or workers changed; workspace-isolation tests where data access changed.
3. Run the relevant `pnpm` test commands (and `test:coverage` where the slice changes covered code).
4. Report what was added, what ran, and the results — accurately.

### `review`
Read-only verdict on whether the slice is done.

- Goals met / missing; scope creep; deviations from the spec.
- **Authorization/workspace scoping** (API + worker); no IDOR; no client-trusted IDs.
- Idempotency where retries/side effects exist.
- AI/RAG safety (grounding, real citations, injection resistance, bounded execution) if AI touched —
  consider the `rag-quality` skill.
- Tests meaningful and passing; the gate actually ran.
- Give a clear **ready / not-ready** verdict with the blocking items. Change nothing in this action.

### `explain`
`git diff main --name-only`, then explain each changed file and how the pieces fit the slice and the module.
Call out anything that diverges from the original docs.

### `complete`
Close out the slice (`WORKFLOW.md` §18).

1. Final review (as `review`); do **not** proceed if the gate is red or goals are unmet.
2. If behavior diverged from the spec, note the deviation — and if a **product** requirement changed,
   stop: that is a **PRD edit requiring approval** (`WORKFLOW.md` §2).
3. Reset `context/current-feature.md`: clear Goals/Notes, **Status: Not Started**.
4. Append a dated **History** entry: date, slice/feature, branch/merge ref, what shipped, files, verification
   results, deviations, known limitations/deferred work.
5. Update related records if needed: the slice file (mark built / adjust), the PRD if an approved
   requirement changed, ADRs if a technical decision changed.
6. Stage only the slice's files; show `git diff --staged`.
7. **Ask for approval before merging.** After approval: merge `--no-ff`, verify, then **ask before deleting
   the branch**.

### Expanding a stub (into a full slice spec)
When `load` targets a stub, or the user asks:
1. Read the stub, the owning PRD's relevant sections, related ADRs, dependencies, and the **previous slice**
   (its shape informs this one).
2. Write the full slice spec in the same structure as `docs/prds/prd-01-slices/S1`/`S2`: title, PRD,
   requirement IDs, dependencies, branch, status; overview; module/file layout with exact paths; config/env
   vars; endpoints/interfaces; behavior incl. security/idempotency; **out of scope**; tests; acceptance
   criteria; risks/defaults.
3. Keep it **concrete and testable**; reference real paths. Do not invent product decisions — a missing
   product answer gets a **question to the user**, not a silent assumption.
4. Update the slices `README.md` index (mark it full). Leave later slices as stubs.

---

## Rules that always apply

- **Never push, merge, or delete a branch without explicit permission.** Local commits on your own
  `feature/*` branch after the gate passes do **not** need pre-approval (`WORKFLOW.md` §8.4).
- Never merge while the verification gate is failing. Never start from `main`.
- Never delete files without clarification — move superseded work to `docs/_archive/`.
- Never invent product decisions; open questions stay open (`docs/planning/ASSUMPTIONS_AND_OPEN_QUESTIONS.md`).
- Never put technology decisions in product PRDs; never mention AI tools in commit messages.
- Scope every query by workspace; workers re-check workspace scope; keep changes minimal.

Report what you did, **what checks actually ran and their results**, and anything needing approval.
