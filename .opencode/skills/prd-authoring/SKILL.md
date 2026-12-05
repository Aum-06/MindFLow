---
name: PRD Authoring
description: Use when writing, revising, or reviewing MindFlow AI product documents (PRDs in docs/prds, product docs in docs/product, planning docs in docs/planning) — enforces the standard structure, requirement IDs, classification tags, and the no-invented-decisions rule.
---

# MindFlow AI — PRD Authoring

Use this when creating or editing product documentation.

## 1. Standard PRD structure (21 items)

Every PRD follows, in order: metadata & status · overview · problem statement · goals · non-goals ·
target users/personas · user stories · functional requirements (unique IDs) · business rules · user
journeys/workflows · permissions & authorization · states & lifecycle · error & edge cases · dependencies
on other modules · functional acceptance criteria · non-functional requirements · analytics &
observability · security & privacy · MVP scope · future enhancements · open questions & assumptions.

See `docs/prds/README.md` for how metadata maps to the header block and the body numbering.

## 2. Requirement IDs

Prefixes: `AUTH`, `WS`, `KH`, `ING`, `SRCH`, `ASSIST`, `RES`, `WF`, `AN`, `INT`, `SEC`, `NOTIF`.
IDs are stable and never reused. Deprecate with a `(deprecated)` marker rather than renumbering.

## 3. Classify every requirement

Tag each as **Confirmed** (stated required) / **Proposed** (reasonable, needs confirmation) /
**Assumption** / **Open** (depends on Q-id) / **Future** / **Out of scope**. Never present an assumption
or open item as confirmed.

## 4. Hard rules

- **Technology-agnostic.** No stacks, schemas, API shapes, or infrastructure. Those go in
  `docs/architecture/`. Exceptions only when a technical constraint materially changes product behavior.
- **Never invent decisions.** Reference `docs/planning/ASSUMPTIONS_AND_OPEN_QUESTIONS.md` and tag affected
  requirements `Open (Qn)`. Do not answer Q1–Q20.
- **Testable language.** No "should be fast" without identifying what must be measured.
- **One owner per behavior.** Do not duplicate business logic across PRDs; reference the owning module.
- **Prevent scope creep.** Keep initial / later / future / open / out-of-scope distinct.

## 5. Consistency checks before finishing

- Every module capability has a clear user outcome.
- Roles, workspace boundaries, and lifecycle terms match across PRDs.
- Dependencies point in a valid order (see `docs/planning/PRODUCT_DEPENDENCIES.md`).
- Cross-check against the primary source `docs/product/MINDFLOW_PRODUCT_KNOWLEDGE.md`; preserve intent.
- Update `docs/planning/REQUIREMENTS_TRACEABILITY.md` when requirements are added or changed.
- Append decisions to the decision log; never erase the question history.
