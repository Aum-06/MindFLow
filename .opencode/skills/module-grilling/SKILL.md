---
name: nodule Grilling
description: Use when starting implementation of a MindFlow module (auth, workspaces, knowledge hub,
  ingestion, search, assistant, research, workflows, analytics, integrations, security, notifications —
  identified by PRD-NN, module name, or a delivery-roadmap phase) — runs a structured grilling session
  over that module's PRD to converge on agreed behavior, settle its open questions, and surface new
  questions before any spec, branch, or code is written.
---

# MindFlow AI — Module Grilling Session

Run this before writing a spec for any module. It implements `WORKFLOW.md` §4 steps 1–3
(Understand → Specify → Inspect) as a structured human discussion.

## When to trigger

- The user signals a module is next up: a PRD id (`PRD-04`), a module name ("ingestion"),
  or a phase from `docs/product/PRODUCT.md` §6 ("Phase 2").
- Not for bug fixes, doc-only tasks, or when a spec already exists and is In Progress.

## Procedure — one PRD section at a time, waiting for the user each round

1. **Read** the target PRD (header + §1–20), its §13 dependencies, and
   `docs/planning/ASSUMPTIONS_AND_OPEN_QUESTIONS.md`.
2. **Interrogate §7 (functional requirements):**
   - Every `Proposed` row → present it; user confirms, amends, splits, or drops it.
   - Every `Assumption` / `Open (Qn)` row → same treatment; the Q-id is context, not a gate.
   - Every `Confirmed` row → spot-check that it still holds; flag rows too broad for one spec slice.
3. **Confirm the guardrails:** §8 business rules, §10 permissions/authorization, §11 states,
   §12 error/edge cases, §14 acceptance criteria (agree the testable form).
4. **Verify §13 dependencies** — is the prerequisite module actually built? If not, flag the slice
   ordering, don't halt the session.
5. **Settle §20:** walk each listed question. But the listed questions are a **seed list, not the
   ceiling** — during every round, actively raise **new questions** that arise naturally:
   - product questions (concurrency, versioning, limits, failure UX, edge flows)
   - architecture questions where a technical fact changes product behavior
   - implementation discoveries (mid-feature, record for later — do not block this session)
6. **Classify every question** (old or new) before moving on:

   | Class | Meaning | Effect |
   |---|---|---|
   | Resolved | Answered now | proceed |
   | Defaulted | No strong opinion → agree a documented default + revisit point | proceed; assumption logged |
   | Deferred | Doesn't touch this slice | note in spec Notes; proceed |
   | Blocking | The spec cannot be written without it | reshape the slice first; only if truly impossible, pause *this slice* — other work continues |

   A question blocks development only if the current spec slice literally cannot be written without
   its answer. Default posture: **discuss, decide or default, leave a written trace — never stall.**
7. **Never invent an answer silently.** Every non-resolved question leaves a trace: the decision
   register (append-only) or the spec Notes.
8. **Conclude with a decision list** (settled Q-ids + agreed requirement changes + defaults) and a
   **blocker list** (only genuine blockers). With explicit approval, reflect outcomes in the PRD
   (re-tag rows, append new questions as Q21+) — PRD edits are approval-gated (`WORKFLOW.md` §2).
9. **Slice** the agreed requirements into ordered vertical spec slices (one branch each). When the user
   asks for it (or by default for a multi-slice module), write each slice as a **slice spec file** under
   `docs/prds/prd-NN-slices/` — `README.md` (index) plus one `Sn-<slug>.md` per slice — following
   `WORKFLOW.md` §5.3. Reference the folder from the PRD header. Then build slices one at a time via
   `/feature load <slice>` → the feature lifecycle (`WORKFLOW.md` §4).

## Hard rules

- Never invent product decisions — open items get a decision, a documented default, or a written
  trace; never a silent assumption (`AGENTS.md` §5.7).
- Never edit PRDs, planning docs, or the question register without explicit approval.
- Never create a branch or write code during the session.
- Questions are not a fixed set: harvest new ones (Q21+) and, if implementation later raises more,
  record them the same way — register entry + feature History (`WORKFLOW.md` §18).
- Keep every discussion point concrete and testable; no vague "should be better" statements.
- Load `prd-authoring` rules when any PRD edit is approved (IDs, tags, technology-agnostic).

## Output of the session

- Decision list: settled questions, agreed requirement changes (old and new Q-ids), defaults set.
- Blocker list: only what genuinely pauses a slice.
- Ordered spec slices with requirement IDs, each mapping to `context/current-feature.md` Goals.
- On approval, the slice spec files under `docs/prds/prd-NN-slices/` (index + `Sn-*.md`), per
  `WORKFLOW.md` §5.3. Writing these files is a documentation step and is approval-gated like any other
  repo change; it does not authorize a branch or code.
