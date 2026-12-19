---
description: Reviews database migrations and schema changes for safety before they are applied. Read-only.
mode: subagent
---

# Migration reviewer (Codex/ChatGPT entry point)

**Canonical playbook:** [`.opencode/agents/migration-reviewer.md`](../../.opencode/agents/migration-reviewer.md)

Reviews Prisma schema changes and migration SQL for safety (versioned not pushed, small, atomic,
indexed-with-query, pgvector care, workspace scoping, idempotency keys, no data loss). Output: summary,
risk level, concerns with file/line, and a go / no-go recommendation. It never runs migrations.

