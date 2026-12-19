---
name: Background Jobs and Idempotency
description: Use when writing or reviewing MindFlow background work (BullMQ processors, ingestion, embedding, research, workflow execution) in the ChatGPT/Codex harness - ensures at-least-once delivery is handled without duplicate side effects.
---

# Background Jobs and Idempotency (Codex/ChatGPT entry point)

**Canonical playbook:** [`.opencode/skills/background-jobs/SKILL.md`](../../../.opencode/skills/background-jobs/SKILL.md)

Rules for at-least-once delivery, stable job IDs, Zod-validated payloads, worker-side scope re-checks,
retry classification, ingestion idempotency keys, and job testing. Full standard: `WORKFLOW.md` §10.

