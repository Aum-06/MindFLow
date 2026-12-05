# ADR-002 — Error Taxonomy and Structured Logging Contract

**Status:** Proposed
**Date:** 2026-12-05
**Deciders:** (pending review)
**Related:** [`ENGINEERING_STANDARDS.md`](../ENGINEERING_STANDARDS.md), [PRD-11](../../prds/PRD-11-ADMINISTRATION-SECURITY-AND-GOVERNANCE.md)

---

## Context

Production systems need consistent error handling, safe error responses, and structured, redacted logs.
Ad-hoc error strings and `console.log` produce inconsistent API responses, leak internals, and make
production incidents hard to investigate.

## Problem

Define a single way to represent errors and to log, so responses are predictable, internals are never
leaked, secrets are never logged, and requests are traceable.

## Options considered

1. **Typed error taxonomy + structured logger + request context.** Pros: consistent responses; safe
   defaults; traceable; redaction. Cons: small upfront structure.
2. **Ad-hoc `res.status().json({ error })` + `console.log`.** Pros: none meaningful. Cons: inconsistent,
   leaky, untraceable.
3. **Framework-specific error helpers (e.g. `http-errors`) only.** Pros: quick. Cons: no project-wide code
   vocabulary or redaction policy; still need logging/context.

## Decision

- A typed `AppError` taxonomy with `ErrorCode → HTTP status`, `expose` flag (4xx expose safe messages, 5xx
  do not), optional `details` and `cause`.
- A single error middleware translating errors to a consistent response shape including `requestId`.
- A shared `@mindflow/observability` package providing a Pino logger with a mandatory redaction policy and
  an async request-context (`runWithContext`/`getRequestId`).
- Apps never use `console.log`; `pino-pretty` is dev-only.

## Trade-offs

- Adds a small shared package and an error vocabulary to learn.
- Redaction paths must be maintained as new sensitive fields appear.

## Consequences

- Positive: consistent, safe API errors; traceable requests; secrets excluded from logs.
- Negative: slightly more ceremony when adding endpoints.
- Follow-up: extend redaction and `AppError` codes as modules land; wire error monitoring into the handler.

## Revisit conditions

- Logging volume/cost or a need for a different transport (e.g. OTLP-only) on the hot path.
- A framework change that provides equivalent guarantees natively.
