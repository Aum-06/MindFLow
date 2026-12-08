---
description: Housekeeping review, then optionally fix selected items
---

Housekeeping check for MindFlow AI. Mode: **$1** (default `check`).

With no mode or `check`, **report only** — change nothing. With `run` / `fix`, list findings and ask which
to fix before changing anything.

Check for:

- `context/current-feature.md` History ordering and leftover in-progress state.
- Stray `console.log`, unused imports/variables, `any`, dead TODOs / `@ts-ignore`.
- `.env.example` drift (missing entries for new variables) and accidental secret exposure.
- Docs out of sync: open questions referenced but missing from the register; ADR index vs
  `docs/architecture/adr/`; links pointing at archived paths (should target `docs/product/PRODUCT.md`).
- Orphaned files or stale references to deleted paths.
- Product docs containing technology decisions (they must not) or PRDs assuming a resolved open question.

Report findings grouped by category with `path:line`. Never delete files without clarification — archive
superseded work under `docs/_archive/`. Get explicit permission before push/merge/branch deletion and
anything production or shared (`WORKFLOW.md` §8.4).
