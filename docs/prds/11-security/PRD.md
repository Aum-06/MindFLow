# PRD-11 — Administration, Security and Governance

Draft for review · [Decision register](../../planning/ASSUMPTIONS_AND_OPEN_QUESTIONS.md) · Q15, Q14, Q17

## First release

Enforce access control and tenant isolation; audit logs for listed events; core privacy/deletion behavior;
core AI security controls; basic operational controls (SEC-001…010). Full hardening matures in Phase 9.

## Requirements

| ID | Requirement | Class |
|---|---|---|
| SEC-001 | The platform enforces authentication, workspace membership, role-based authorization, resource ownership/permissions, server-side checks, and tenant isolation. | Confirmed |
| SEC-002 | Every protected resource access is authorized. | Confirmed |
| SEC-003 | Audit logs capture events including workspace created, member invited/removed, role changed, document uploaded/deleted, integration connected, settings modified, administrative action. | Confirmed |
| SEC-004 | Audit records capture actor, action, resource, timestamp, and outcome; avoid unnecessary sensitive content. | Confirmed |
| SEC-005 | Data privacy defines: data retention, document deletion, account deletion, workspace deletion, data export, sensitive data handling, AI provider data handling, integration data handling. | Confirmed |
| SEC-006 | AI security accounts for: prompt injection, malicious document content, unsafe tool execution, unauthorized retrieval, cross-workspace leakage, model output validation, excessive agent execution, sensitive information exposure. | Confirmed |
| SEC-007 | Operational controls include usage quotas, rate limits, request monitoring, queue monitoring, failed-job inspection, error tracking, administrative configuration. | Confirmed |
| SEC-008 | Sensitive credentials remain server-side; private documents are not publicly accessible. | Confirmed |
| SEC-009 | AI tools operate with explicitly granted capabilities. | Confirmed |
| SEC-010 | Sensitive information is not unnecessarily logged or sent to analytics. | Confirmed |
| SEC-011 | Data-retention and deletion policies are open. | Open (Q15) |

## Rules

- Tenant isolation is absolute: resources of one workspace are never accessible to unrelated workspaces
  (SEC-001/002), including through search, AI, and background workers.
- Server-side authorization is mandatory; the client is never trusted (SEC-002).
- Audit records avoid storing unnecessary sensitive content (SEC-004).
- AI never makes authorization decisions; tools are least-privilege (SEC-006/009).
- Privacy policy governs deletion semantics across all modules (SEC-005, Q15).

## Acceptance cases

- A user cannot access any resource outside their workspaces, including via search and AI.
- Audit events are recorded for the listed actions with actor/action/resource/time/outcome.
- Deletion of a document removes its derived data (chunks/embeddings) per policy.
- A prompt-injection payload in a document or web page does not alter system behavior.
- Sensitive credentials never appear in logs or analytics.
- Rate limits and quotas can be applied to sensitive endpoints.

## Security and privacy

This entire PRD is security/privacy. Key guarantees: tenant isolation (SEC-001/002), server-side
authorization (SEC-002), secret isolation (SEC-008), least-privilege AI tools (SEC-009), sensitive-data
redaction (SEC-010), and defined retention/deletion (SEC-005, Q15).
