---
description: Produce a focused brief for an open product decision (Q-id)
agent: prd-writer
subagent: true
---

Produce a **decision brief** for open product decision **$1** (e.g. `Q1`, `Q3`, or several: `Q1 Q3`).

Read `docs/planning/ASSUMPTIONS_AND_OPEN_QUESTIONS.md` for the question, and the affected PRDs.

For each requested decision, provide:

1. **The question** and its current status (Open / Provisional).
2. **Why it matters** — what product surface and which phases it blocks.
3. **Options** — concrete choices, each with its scope/effort delta and which phases it affects.
4. **Trade-offs** — what each option gains and costs (especially security, scope, timeline).
5. **Recommendation** — a suggested option with rationale, clearly marked as a recommendation, not a
   decision.
6. **Impact if deferred** — what cannot be built until it is resolved.
7. **Which PRDs and requirement IDs** would change.

Do **not** decide it. The user decides. Do not invent product decisions; do not edit files — return the
brief as your report so the main agent/user can act on it.
