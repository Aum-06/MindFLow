---
name: Background Jobs and Idempotency
description: Use when writing or reviewing MindFlow background work — BullMQ processors, document ingestion, embedding generation, research execution, or workflow execution — to ensure at-least-once delivery is handled safely without duplicate side effects.
---

# MindFlow AI — Background Jobs and Idempotency

MindFlow runs long operations asynchronously (ingestion, embedding, research, workflows). Async work is
where MVPs break. Follow these rules.

## 1. Assume at-least-once

BullMQ can re-run a job after a worker crash. Processors **must be idempotent** — never assume exactly-once.

## 2. Core rules

- Use **stable job IDs** (e.g. `ingest:<documentId>:<version>`) to prevent duplicate enqueues.
- **Validate job payloads with Zod** inside the worker; never trust the payload.
- **Re-check workspace and resource scope inside the worker** — the enqueue-time check is not enough.
- Bound retries with exponential backoff; classify **retryable** vs **non-retryable**. Never retry
  authorization failures or permanently malformed data.
- Every stage: explicit status, error classification, timeout, correlation ID, structured logs.
- Set concurrency limits per queue; respect provider rate limits.

## 3. Ingestion idempotency (the critical case)

Repeated retries must not create duplicate chunks or embeddings:

- Chunks keyed by `(documentId, version, chunkIndex)` with a unique constraint.
- Embeddings keyed by `(chunkId, modelId)` — **upsert**, never blind insert.
- The document moves through an explicit state machine; a completed stage is not repeated.
- Reprocessing clears/supersedes prior derived rows in the same transaction as the new write.

## 4. Queues (initial candidates)

`document-ingestion`, `document-reprocessing`, `document-deletion`, `embedding-generation`,
`research-execution`, `workflow-execution`, `notifications`.

## 5. Testing

Test each processor for: successful processing, retry behavior, **duplicate delivery**, idempotency,
timeout behavior, and permanent failure handling. A duplicate run must yield the same result.

## 6. Observability

Track waiting/active/completed/failed/stalled jobs, retry counts, waiting time, processing duration,
worker concurrency, and failure reasons. Surface queue health on protected operational dashboards.

See `WORKFLOW.md` §10 for the full standard.
