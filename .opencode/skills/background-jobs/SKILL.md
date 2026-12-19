---
name: Background Jobs and Idempotency
description: Use when writing or reviewing MindFlow background work — BullMQ processors, document ingestion, embedding generation, research execution, or workflow execution — to ensure at-least-once delivery is handled safely without duplicate side effects.
---

# MindFlow AI — Background Jobs and Idempotency

The canonical rule is **`WORKFLOW.md` §10**. Read it. This skill is the quick checklist, not a second
copy of the standard.

## Assume at-least-once

BullMQ can re-run a job after a worker crash. Processors **must be idempotent**.

## Checklist per processor

- [ ] **Stable job id** (e.g. `ingest:<documentId>:<version>`) to prevent duplicate enqueues.
- [ ] **Zod-validate the payload** inside the worker; never trust it.
- [ ] **Re-check workspace and resource scope** in the worker — the enqueue-time check is not enough.
- [ ] **Bounded retries** with exponential backoff; classify retryable vs. non-retryable. Never retry
      authorization failures or permanently malformed data.
- [ ] Explicit **status**, error classification, **timeout**, correlation id, structured logs.
- [ ] **Concurrency limit** per queue; respect provider rate limits.

## Ingestion idempotency (the critical case)

- Chunks keyed by `(documentId, version, chunkIndex)` with a unique constraint.
- Embeddings keyed by `(chunkId, modelId)` — **upsert**, never blind insert.
- The document moves through an explicit state machine; a completed stage is not repeated.
- Reprocessing clears/supersedes prior derived rows in the same transaction as the new write.

## Testing

Each processor: successful processing, retry behavior, **duplicate delivery**, idempotency, timeout
behavior, and permanent failure handling. A duplicate run must yield the same result.
