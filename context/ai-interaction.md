# AI Interaction — MindFlow AI

The collaboration contract between the human developer and AI coding agents. Keep this short: the
engineering workflow lives in `WORKFLOW.md`, and each rule has one canonical home — see the authority
map in `AGENTS.md` §3.

---

## 1. Operating principles

- The repository is the source of truth; chat history is not.
- Make the smallest change that satisfies the approved spec.
- Prefer precise, testable requirements over vague intent.
- Separate confirmed facts from assumptions; label uncertainty.
- Point at exact file paths, not "the ingestion file".

## 2. When to ask vs. when to proceed

Default posture: **discuss, decide or default, leave a written trace — never stall.** A question stops
work only when the current unit of work literally cannot be written without its answer. Classify every
question:

| Class | Meaning | Action |
|---|---|---|
| **Resolved** | Answered now (by the user or an approved decision). | Proceed. |
| **Defaulted** | No strong opinion; a documented default is agreed with a revisit point. | Proceed; log the default in the decision register. |
| **Deferred** | Real, but outside the current unit of work. | Note it; proceed. |
| **Blocking** | The spec cannot be written without it. | Ask the user; pause only this unit of work — other work continues. |

Ask before: large refactors, architectural changes, resolving a listed open product decision, or any
approval-gated action (§3).

## 3. Approval boundary

Full policy and rationale: `WORKFLOW.md` §8.4. In one line: approval is for **irreversible, shared, or
paid** actions — push, merge, branch deletion, migrations on shared environments, new
infrastructure/paid services. Local commits on your own `feature/*` / `fix/*` branch are free once the
verification gate passes. Never delete files without clarification — archive under `docs/_archive/`.

## 4. The change lifecycle

Six steps, defined in `WORKFLOW.md` §4: **Specify → Branch → Implement → Verify → Review → Close out.**
One unit of work = one branch = one reviewable diff.

## 5. Context management

- Load only the context a task needs (`WORKFLOW.md` §15). The always-on layer is `AGENTS.md`.
- One unit of work per session/branch; start fresh for unrelated work.
- Save durable decisions in repository files, not only in chat.
- Update `current-feature.md` with exact progress before ending a session.

## 6. Communication

- Be concise; explain non-obvious decisions briefly.
- Report what actually ran and what remains unverified — never claim a check passed unless it did.
- Surface conflicts between spec and implementation instead of silently resolving them.
