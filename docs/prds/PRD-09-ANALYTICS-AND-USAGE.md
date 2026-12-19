# PRD-09 — Analytics and Usage

**Document Type:** Product Requirements Document
**Module:** 9 — Analytics and Usage
**Prefix:** AN
**Status:** Draft for Review (condensed 2026-12-19)
**Source of Truth:** [../product/MINDFLOW_PRODUCT_KNOWLEDGE.md](../product/MINDFLOW_PRODUCT_KNOWLEDGE.md)
**Related:** [PRD-06](./PRD-06-AI-KNOWLEDGE-ASSISTANT.md), [PRD-07](./PRD-07-AI-RESEARCH-AGENT.md), [PRD-11](./PRD-11-ADMINISTRATION-SECURITY-AND-GOVERNANCE.md)
**Slices:** none yet — write just-in-time before building ([../../WORKFLOW.md](../../WORKFLOW.md) §5.3)

---

## Scope

Visibility into platform usage, AI consumption, workspace activity, and operational performance. Serves two
concerns: product/workspace analytics for users and admins, and operational analytics for operators. It does
**not** own business logic of other modules and does not replace audit logs (PRD-11).

## Functional requirements

| ID | Requirement | Class |
|---|---|---|
| AN-001 | Product usage metrics include documents uploaded, documents processed, storage consumption, AI conversations, research tasks, workflow executions, active users, workspace activity. | Confirmed |
| AN-002 | AI usage metrics include model usage, input/output tokens, embedding usage, estimated cost, request count, average latency, failed requests, usage by workspace. | Confirmed |
| AN-003 | Operational metrics include API latency/error rates, worker job throughput/failures, queue delays, processing duration, search latency, AI latency, external provider failures. | Confirmed |
| AN-004 | Usage limits may include upload size, storage, AI requests, research executions, workflow executions, concurrent processing. | Confirmed |
| AN-005 | The product defines how users are informed when limits are approached or exceeded. | Confirmed |
| AN-006 | Product analytics and operational analytics are treated as distinct concerns. | Confirmed |
| AN-007 | Exact metrics depend on provider availability and the metering model (open refinement). | Proposed |
| AN-008 | Initial usage limits are open. | Open (Q14) |
| AN-009 | Which product analytics are visible to workspace administrators is open. | Open (Q18) |
| AN-010 | Subscription/pricing model is open. | Open (Q17) |

## MVP boundary

Basic product usage, AI usage, and operational metrics; usage-limit support and notifications (AN-001…006).
A thin slice (usage events + token/cost) lands alongside PRD-06; the full pass lands last. Limits (Q14),
admin visibility (Q18), and pricing (Q17) decided later.

## Open questions

Q14 (limits), Q17 (pricing), Q18 (admin visibility), Q15 (analytics retention).

## Dependencies

Attaches laterally to events from all modules; AI token/cost from PRD-06/07.

---

> **Condensed 2026-12-19.** Prior full text preserved at
> [../_archive/prds/PRD-09-ANALYTICS-AND-USAGE.md](../_archive/prds/PRD-09-ANALYTICS-AND-USAGE.md).

