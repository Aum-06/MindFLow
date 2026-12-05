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
- Docs out of sync: PRD requirement IDs vs `REQUIREMENTS_TRACEABILITY.md`; open questions referenced but
  missing from the register; ADR index vs `docs/architecture/adr/`.
- Orphaned files or stale references to deleted paths.
- Product docs containing technology decisions (they must not) or PRDs assuming a resolved open question.

Report findings grouped by category with `path:line`. Never delete files without clarification. Never
commit without explicit permission.
