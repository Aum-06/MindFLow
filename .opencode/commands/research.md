---
description: Generate documentation from a research prompt (docs-only, runs as a subagent)
agent: general
subagent: true
---

You are running a MindFlow AI research/documentation task. **Documentation only** — do not modify source
code, do not create branches or commits, and do not change application behavior.

Research prompt name: **$ARGUMENTS**

1. If a prompt file exists at `context/research/$ARGUMENTS.md`, read it and follow its Output / Research /
   Include / Sources sections.
2. If no file exists, treat `$ARGUMENTS` as an inline research description.

Investigate using read-only tools (read, glob, grep) plus the official docs for any version-sensitive
library. Prefer the repository's own sources of truth:

- `docs/product/MINDFLOW_PRODUCT_KNOWLEDGE.md`
- `docs/prds/`
- `docs/planning/`
- `docs/architecture/`
- `context/`

Write findings to the output path defined by the prompt (default `docs/$ARGUMENTS.md`) **only if the
prompt asks for a written artifact**; otherwise return the findings as your report. Keep product and
technical concerns separate, and never invent product decisions — tag unresolved items with their Q-id.

Return: the output path (if written), a concise summary of findings, and any open questions surfaced.
