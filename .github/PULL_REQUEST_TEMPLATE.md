# Summary

<!-- One or two sentences: what this changes and why. Reference the PRD and requirement IDs. -->

**PRD / requirement IDs:**
**Slice / feature:**
**Branch:**

## Definition of Done (WORKFLOW.md §7.3)

- [ ] All in-scope requirements implemented; acceptance criteria satisfied.
- [ ] Authorization and workspace scoping verified — **API and worker**.
- [ ] Retried operations produce no duplicate side effects (jobs/workflows).
- [ ] Grounded AI output carries traceable citations (where applicable).
- [ ] Tests added or updated where the logic warrants it.
- [ ] `pnpm verify` passes (lint + format + typecheck + test + build).
- [ ] No unrelated changes; no secrets or sensitive data exposed.
- [ ] Spec and History updated (`context/current-feature.md`).

## Verification

<!-- Report what actually ran and its result. Do not claim a check passed unless it did. -->

- `pnpm verify`:
- Live browser round-trip (UI changes only):
- Migration validation (schema changes only):

## Notes

<!-- Deviations from the spec and their reasons; known limitations or deferred work. -->
