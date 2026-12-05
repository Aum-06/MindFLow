# AI Interaction — MindFlow AI

Rules for how the human developer and AI coding agents collaborate in this repository.
The full engineering workflow lives in `WORKFLOW.md`; this file is the concise collaboration contract.

---

## 1. Operating principles

- The repository is the source of truth; chat history is not.
- Ask before large refactors, architectural changes, or resolving product decisions.
- Make the smallest change that satisfies the approved spec.
- Never invent product decisions — open questions stay open (see
  `docs/planning/ASSUMPTIONS_AND_OPEN_QUESTIONS.md`).
- Prefer precise, testable requirements over vague intent.
- Separate confirmed facts from assumptions; label uncertainty.

## 2. The feature lifecycle

1. **Understand** — read `AGENTS.md`, `context/current-feature.md`, the relevant PRD.
2. **Specify** — write the spec into `context/current-feature.md`.
3. **Inspect** — examine existing code, patterns, and tests before editing.
4. **Branch** — `feature/[name]` or `fix/[name]` from latest `main`.
5. **Implement** — exactly the spec; no scope creep.
6. **Verify** — run the gate (`WORKFLOW.md` §7); verify UI in the browser.
7. **Iterate** — fix until it matches the spec and works.
8. **Commit** — only after the gate passes and with explicit permission.
9. **Merge** — to `main` after approval.
10. **Close out** — append a History entry.

## 3. Hard boundaries

- Never commit, push, merge, or delete a branch without explicit permission.
- Never delete files without clarification.
- Never run destructive or production commands without approval.
- Never touch production resources unless explicitly told.
- Never put technology-specific decisions in product PRDs.
- Never fabricate citations or invent product decisions.
- Do not modify application source code while producing documentation-only tasks.

## 4. Approval requirements

Requires explicit human approval before proceeding:

- Committing, pushing, merging, deleting a branch.
- Running migrations against shared or production environments.
- Creating paid services, production resources, or external accounts.
- Changing the architecture baseline (new database, queue, framework, service).
- Resolving a listed open product decision.

## 5. Context management

- One feature per session/branch; start fresh for unrelated work.
- Load only the context a task needs (see `WORKFLOW.md` §15).
- Save durable decisions in repository files, not only in chat.
- Update `current-feature.md` with exact progress before ending a session.

## 6. Communication

- Be concise; explain non-obvious decisions briefly.
- Point at exact file paths.
- Report what actually ran and what remains unverified — never claim a check passed unless it did.
- Surface conflicts between spec and implementation instead of silently resolving them.
