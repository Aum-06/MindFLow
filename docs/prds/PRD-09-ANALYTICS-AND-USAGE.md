# PRD-09 — Analytics and Usage Management

**Document Type:** Product Requirements Document
**Module:** 9 — Analytics and Usage Management
**Prefix:** `AN`
**Status:** Draft for Review
**Source of Truth:** [`../product/MINDFLOW_PRODUCT_KNOWLEDGE.md`](../product/MINDFLOW_PRODUCT_KNOWLEDGE.md) §12
**Related:** [PRD-11](./PRD-11-ADMINISTRATION-SECURITY-AND-GOVERNANCE.md), [PRD-06](./PRD-06-AI-KNOWLEDGE-ASSISTANT.md), [PRD-07](./PRD-07-AI-RESEARCH-AGENT.md)

---

## 1. Overview

Analytics and Usage Management provides visibility into platform usage, AI consumption, workspace
activity, and operational performance. It serves two distinct concerns: **product/workspace analytics** for
users and administrators, and **operational analytics** for platform operators.

## 2. Problem statement

Without measurement, users cannot understand consumption, administrators cannot govern usage, and
operators cannot detect reliability or cost problems. The platform must make usage and system behavior
visible — without capturing sensitive content.

## 3. Goals

- Provide product usage metrics (documents, storage, conversations, research, workflows, activity).
- Provide AI usage metrics (models, tokens, embeddings, cost, latency, failures, per-workspace).
- Provide operational metrics (API, worker, queue, processing, search, AI, provider failures).
- Support configurable usage limits and inform users when limits are approached/exceeded.

## 4. Non-goals

- Owning business logic of other modules.
- Replacing audit logs (PRD-11) or operational observability platforms.
- Serving as the authoritative source for billing-grade accounting (durable usage records do that).
- Defining pricing (open decision Q17).

## 5. Target users and personas

Workspace Administrator, platform operators, and (for their own usage) general users. See
[`../product/USER_PERSONAS.md`](../product/USER_PERSONAS.md).

## 6. User stories

- As an admin, I can see documents, storage, and activity for my workspace.
- As an admin, I can see AI usage and estimated cost for my workspace.
- As a user, I am informed when I approach a limit.
- As an operator, I can see latency, error rates, queue health, and provider failures.

## 7. Functional requirements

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

## 8. Business rules

- Analytics must not capture sensitive content: no document contents, prompts, credentials, or personal
  data beyond allowlisted properties (PRD-11).
- Product events are allowlisted; operational metrics use bounded cardinality (no user/document/request IDs
  as labels).
- Durable application usage records (not metrics systems) are the source of truth for quota/billing-grade
  accounting.
- Usage limits are enforced by the owning module; analytics reports them.

## 9. User journeys and workflows

**Admin review:** open workspace analytics → view usage and AI consumption → (if applicable) see limit
status.
**Operator review:** open operational dashboards → inspect latency/errors/queue/provider health →
investigate via traces/logs.
**Limit warning:** usage approaches limit → user notified (PRD-12) → usage blocked or throttled per policy.

## 10. Permissions and authorization expectations

- Workspace analytics are visible to authorized roles (Owner/Admin) per Q18; a user sees only their
  permitted scope.
- Operational analytics are restricted to platform operators.
- No user can view another workspace's analytics.

## 11. States and lifecycle behavior

Usage records accumulate per event/period. Limit state: `under` → `approaching` → `exceeded` → `reset`.
Analytics are read-only projections; they do not mutate source data.

## 12. Error and edge-case handling

- Missing provider usage data → metric marked unavailable/estimated, not fabricated.
- Analytics ingestion failure → does not block user operations; recorded as an observability issue.
- Limit enforcement race → owning module enforces atomically; analytics reflects the outcome.

## 13. Dependencies on other modules

| Depends on | Why |
|---|---|
| All modules | Emit the events/metrics analytics summarizes. |
| PRD-11 Security | Privacy, redaction, audit separation, access control. |
| PRD-12 Notifications | Limit-warning and usage notices. |
| PRD-06/07 | AI token/cost sources. |

## 14. Functional acceptance criteria

- An admin can view document, storage, and activity counts for their workspace.
- AI token usage and estimated cost are visible per workspace where provider data exists.
- Operational dashboards show API latency, error rate, queue depth, and provider failures.
- A user receives a notification when approaching a configured limit.
- Analytics never display document contents or credentials.

## 15. Non-functional requirements

- Metrics use bounded-cardinality labels; latency uses histograms.
- Analytics queries are bounded and paginated; they do not degrade operational performance.
- Alert thresholds are based on observed baselines and service objectives, not guesses.

## 16. Analytics and observability requirements

- Product analytics (allowlisted events/properties) via the product analytics system.
- Operational metrics via the metrics backend; logs/traces via their own systems.
- Clear signal ownership to avoid duplicating the same telemetry across platforms (PRD-11).

## 17. Security and privacy considerations

- No sensitive content in analytics or metrics (PRD-11).
- Analytics respect workspace isolation.
- Retention of analytics data follows policy (Q15).

## 18. MVP scope

Basic product usage, AI usage, and operational metrics; usage-limit support and notifications (AN-001…006).
Exact limits (Q14), admin visibility (Q18), and pricing (Q17) are decided later.

## 19. Future enhancements

- Deeper cost attribution and forecasting.
- Team-level AI quality dashboards (ties to AI evaluation).
- Configurable per-workspace quota management UI.

## 20. Open questions and assumptions

| ID | Question | Impact | Approval |
|---|---|---|---|
| Q14 | Initial usage limits? | Enforcement and UX. | Required |
| Q17 | Subscription/pricing model? | Metering and billing. | Required |
| Q18 | Which analytics are visible to admins? | Admin UI scope. | Required |
| Q15 | Retention of analytics data? | Data lifecycle. | Required |

**Assumption:** The initial release reports usage and enforces simple limits; sophisticated billing is
deferred.
