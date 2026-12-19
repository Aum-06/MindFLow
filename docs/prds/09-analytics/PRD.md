# PRD-09 — Analytics and Usage Management

Draft for review · [Decision register](../../planning/ASSUMPTIONS_AND_OPEN_QUESTIONS.md) · Q14, Q17, Q18, Q15

## First release

Basic product usage, AI usage, and operational metrics; usage-limit support and notifications (AN-001…006).
Exact limits (Q14), admin visibility (Q18), and pricing (Q17) are decided later.

## Requirements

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

## Rules

- Analytics must not capture sensitive content: no document contents, prompts, credentials, or personal
  data beyond allowlisted properties (PRD-11).
- Product events are allowlisted; operational metrics use bounded cardinality (no user/document/request IDs
  as labels).
- Durable application usage records (not metrics systems) are the source of truth for quota/billing-grade
  accounting.
- Usage limits are enforced by the owning module; analytics reports them.

## Acceptance cases

- An admin can view document, storage, and activity counts for their workspace.
- AI token usage and estimated cost are visible per workspace where provider data exists.
- Operational dashboards show API latency, error rate, queue depth, and provider failures.
- A user receives a notification when approaching a configured limit.
- Analytics never display document contents or credentials.

## Security and privacy

- No sensitive content in analytics or metrics (PRD-11).
- Analytics respect workspace isolation.
- Retention of analytics data follows policy (Q15).
