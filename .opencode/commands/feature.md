---
description: Drive the MindFlow feature lifecycle (load/start/review/explain/test/complete)
---

You are running a MindFlow AI feature-lifecycle action. The full workflow is in `WORKFLOW.md`; the active
task lives in `context/current-feature.md`. Read both before acting.

Requested action: **$1**
Additional input: **$ARGUMENTS**

Interpret `$1` as one of:

- **`load`** — Populate `context/current-feature.md`. With a PRD id or spec name, read the relevant
  `docs/prds/*.md` and reference its requirement IDs. With free text, use it as the goal. Write Goals,
  set Status to *Not Started*. Do not invent requirements.
- **`start`** — Verify Goals are populated, set Status to *In Progress*, create/checkout `feature/<name>`,
  then implement goal by goal. Never work on `main`. Follow the verification gate in `WORKFLOW.md` §7.
- **`test`** — Identify new/changed services, repositories, and utilities; add Vitest tests for meaningful
  logic (and job-idempotency tests where jobs changed); run the relevant `pnpm` test commands; report
  results.
- **`review`** — Check goals met/missing, scope creep, correct workspace/authorization scoping, test
  coverage, and (if AI/RAG touched) grounding/citation safety. Give a ready / not-ready verdict.
- **`explain`** — `git diff main --name-only`, then explain each changed file and how the pieces fit.
- **`complete`** — Final review; reset `context/current-feature.md`; append a dated History entry
  (workflow §18); stage intended files; **ask for permission before committing**; then merge `--no-ff`
  and delete the branch only with approval.

Rules that always apply:

- Never commit, push, merge, or delete a branch without explicit permission.
- Never merge while the verification gate is failing.
- Never delete files without clarification.
- Keep changes minimal and consistent with existing patterns.
- Every query scoped by workspace; workers re-check workspace scope.

Report what you did, what checks actually ran, and anything needing approval.
