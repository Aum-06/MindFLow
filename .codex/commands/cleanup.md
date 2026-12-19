---
description: Housekeeping review, then optionally fix selected items
---

# /cleanup (Codex/ChatGPT entry point)

**Canonical playbook:** [`.opencode/commands/cleanup.md`](../../.opencode/commands/cleanup.md)

Report-only by default; with `run`/`fix`, list findings and confirm before changing anything. Checks
History state, stray debug code, `.env.example` drift, doc/ADR coherence, stale or archived-path links,
and tech leakage into product docs. Never deletes files without clarification.

