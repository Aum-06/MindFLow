# MindFlow AI — Architecture Documentation

**Status:** Draft for Review

Technical documentation for MindFlow AI. This folder holds technology and engineering decisions.
Product intent lives in [`../product/`](../product/) and [`../prds/`](../prds/) and stays
technology-agnostic.

---

## Contents

| Document | Purpose |
|---|---|
| [TECH_STACK_AND_ENGINEERING.md](./TECH_STACK_AND_ENGINEERING.md) | Proposed technology baseline: stack, architecture, infrastructure, standards. |
| [ENGINEERING_STANDARDS.md](./ENGINEERING_STANDARDS.md) | **Enforceable production-grade standard** every app must follow. |
| [CI_PIPELINE.md](./CI_PIPELINE.md) | What runs on every push: CI, security scans, Dependabot — and how to read failures. |
| [adr/](./adr/) | Architecture Decision Records (one per significant decision). |

---

## Architecture Decision Records (ADRs)

Significant architecture decisions are recorded as ADRs using the template in
[`adr/ADR-000-template.md`](./adr/ADR-000-template.md).

Each ADR documents: **Context · Problem · Options · Decision · Trade-offs · Consequences · Revisit
conditions.**

ADR status legend: **Proposed** = recorded, awaiting review; **Accepted** = ratified.

Recorded ADRs:

| ADR | Title | Status |
|---|---|---|
| [ADR-001](./adr/ADR-001-modular-monolith.md) | Modular Monolith Architecture | Proposed |
| [ADR-002](./adr/ADR-002-error-and-logging-contract.md) | Error Taxonomy and Structured Logging Contract | Proposed |
| [ADR-003](./adr/ADR-003-production-gates.md) | Production Quality Gates from the Start | Proposed |
| [ADR-010](./adr/ADR-010-application-owned-authentication.md) | Application-Owned Authentication (supersedes the earlier Clerk plan; Q21) | Accepted |
| [ADR-019](./adr/ADR-019-session-and-token-strategy.md) | Session and Token Strategy (access/refresh, rotation, reuse detection) | Accepted |

Planned ADRs (create when the decision is actually made — do not pre-fill decisions). Numbers are
provisional until recorded:

| Planned # | Title |
|---|---|
| ADR-004 | React and Vite Frontend |
| ADR-005 | Express API and Separate Worker |
| ADR-006 | Neon PostgreSQL |
| ADR-007 | Prisma and pgvector |
| ADR-008 | BullMQ and Redis |
| ADR-009 | Cloudflare R2 Storage |
| ADR-011 | Vercel AI SDK for Standard AI Operations |
| ADR-012 | LangGraph for Research Orchestration |
| ADR-013 | Langfuse for AI Observability |
| ADR-014 | OpenTelemetry Instrumentation |
| ADR-015 | Sentry for Error Monitoring |
| ADR-016 | Grafana Observability Strategy |
| ADR-017 | Deployment Architecture |
| ADR-018 | AI Data Privacy and Retention |

> Note: `TECH_STACK_AND_ENGINEERING.md` §30 sketches a suggested ADR list; recorded ADRs
> (ADR-001…003) take precedence, and the remainder above is a plan, not a commitment.

> An ADR marked "Proposed" is not yet a ratified decision. The technology baseline in
> `TECH_STACK_AND_ENGINEERING.md` is itself marked **Proposed Baseline — Requires Review**.

---

## Rules

- Technical decisions do **not** go into product PRDs.
- New major technology (database, queue, framework, service) requires a documented proposal/ADR before use
  (see [`../../WORKFLOW.md`](../../WORKFLOW.md) §3 and the tech doc §31).
- Keep this index in sync when ADRs are added.
