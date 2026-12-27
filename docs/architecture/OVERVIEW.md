# MindFlow architecture

The React web app calls the Express API. The worker is a separate process for background jobs. Validation and observability are shared packages. Check [progress](../PROGRESS.md) for delivery status.

See [deployment environments](DEPLOYMENT.md) for local development and the agreed production hosting targets.

Planned boundaries run from workspace-owned knowledge through ingestion to shared authorized retrieval. Assistant and research use that retrieval path. Workflows coordinate operations with bounded retries. Recheck workspace scope at each execution boundary.

- [ADR-001 — Modular Monolith Architecture](adr/ADR-001-modular-monolith.md) · Proposed
- [ADR-002 — Application-owned authentication](adr/ADR-002-application-owned-authentication.md) · Accepted
- [ADR-003 — Session and token strategy](adr/ADR-003-session-and-token-strategy.md) · Accepted
- [ADR-004 — Private document source storage](adr/ADR-004-private-document-storage.md) · Accepted

For a consequential change, assign the next sequential ID at creation and keep it permanent. Record the driver, alternatives, decision, cost and revisit condition. Link replacements to superseded records.

In PR 10 and its decision log, authentication was ADR-010 and sessions were ADR-019. The former ADR-002 and ADR-003 covered operational conventions. Use [shared errors](../../apps/api/src/http/errors.ts), [log redaction](../../packages/observability/src/logger.ts) and [CI](../../.github/workflows/ci.yml) for current behavior.
