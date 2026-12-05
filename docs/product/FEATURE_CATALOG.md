# MindFlow AI — Feature Catalog

**Document Type:** Product Documentation
**Status:** Draft for Review
**Source of Truth:** [`MINDFLOW_PRODUCT_KNOWLEDGE.md`](./MINDFLOW_PRODUCT_KNOWLEDGE.md)

A single index of capabilities by module, with the requirement prefix and the owning PRD. This catalog
does not replace the PRDs; it is a navigational and completeness check.

---

## Module 1 — Authentication & User Management (`AUTH`)

| Capability | PRD | Notes |
|---|---|---|
| User registration | [PRD-01](../prds/PRD-01-AUTH-AND-USER-MANAGEMENT.md) | Provider method per selected auth (Open Q16) |
| User login / logout / sessions | PRD-01 | Expired sessions, unauthorized access |
| User profile (view/update) | PRD-01 | Display name, preferences, image where supported |
| Account management | PRD-01 | Settings, deletion request, lifecycle |
| User onboarding | PRD-01 | Create/join workspace → upload → assistant |

## Module 2 — Workspace & Collaboration (`WS`)

| Capability | PRD | Notes |
|---|---|---|
| Workspace creation & switching | [PRD-02](../prds/PRD-02-WORKSPACES-AND-COLLABORATION.md) | Active workspace = auth context |
| Workspace settings | PRD-02 | Name, description, preferences, usage |
| Member invitations | PRD-02 | Invite, resend, revoke, remove |
| Role-based access control | PRD-02 | Owner / Admin / Member / Viewer |
| Resource-level permissions | PRD-02 | Designed for; may not ship fully in v1 |
| Collaboration (shared resources) | PRD-02 | Shared collections, reports, conversations, templates |

## Module 3 — Knowledge Hub (`KH`)

| Capability | PRD | Notes |
|---|---|---|
| Document upload (single/multi) | [PRD-03](../prds/PRD-03-KNOWLEDGE-HUB.md) | Progress, failures, retry |
| Document library (browse/search/filter/sort) | PRD-03 | Metadata, status |
| Folder management | PRD-03 | Hierarchy TBD (Open Q3) |
| Collections | PRD-03 | Logical grouping, AI scope |
| Tags | PRD-03 | Create/assign/filter/remove |
| Document preview | PRD-03 | Text/rendered content, metadata |
| Document lifecycle (rename/move/delete) | PRD-03 | Deletion spans derived data |
| Processing status display | PRD-03 | State machine owned by Ingestion |

## Module 4 — Document Ingestion & Processing (`ING`)

| Capability | PRD | Notes |
|---|---|---|
| File validation | [PRD-04](../prds/PRD-04-DOCUMENT-INGESTION.md) | Type, content, size, ownership |
| Text extraction | PRD-04 | Preserve page/section/order |
| Content normalization | PRD-04 | Retain source references |
| Chunking | PRD-04 | Configurable, evaluated |
| Embedding generation | PRD-04 | Linked to doc/workspace/chunk/model |
| Failure handling | PRD-04 | Retryable/non-retryable, timeout, dedup |
| Reprocessing | PRD-04 | Preserve identity; no partial exposure |

## Module 5 — Search & Retrieval (`SRCH`)

| Capability | PRD | Notes |
|---|---|---|
| Basic search | [PRD-05](../prds/PRD-05-SEARCH-AND-RETRIEVAL.md) | Names, metadata, tags |
| Full-text search | PRD-05 | Passage-level |
| Semantic search | PRD-05 | Embeddings |
| Hybrid search | PRD-05 | Preferred long-term direction |
| Filtered search | PRD-05 | Workspace/collection/folder/type/tags/date |
| Result metadata | PRD-05 | Enough to identify origin |

## Module 6 — AI Knowledge Assistant (`ASSIST`)

| Capability | PRD | Notes |
|---|---|---|
| Conversational interface | [PRD-06](../prds/PRD-06-AI-KNOWLEDGE-ASSISTANT.md) | History, rename, delete, new |
| Knowledge scope selection | PRD-06 | Scopes TBD (Open Q5) |
| Retrieval-augmented generation | PRD-06 | Shared retrieval |
| Streaming responses | PRD-06 | Progressive display |
| Source citations | PRD-06 | **Core; never fabricate** |
| Follow-up questions | PRD-06 | History safety |
| Feedback | PRD-06 | Helpful/incorrect/etc. |
| Assistant behavior guardrails | PRD-06 | Grounding, injection resistance |

## Module 7 — AI Research Agent (`RES`)

| Capability | PRD | Notes |
|---|---|---|
| Research initiation | [PRD-07](../prds/PRD-07-AI-RESEARCH-AGENT.md) | Scope: internal/external/both |
| Research planning | PRD-07 | Reviewable plan |
| Internal knowledge research | PRD-07 | Reuses shared retrieval |
| External web research | PRD-07 | URL/title/metadata preserved |
| Multi-step execution | PRD-07 | Bounded |
| Source verification | PRD-07 | Facts vs inferences vs conflicts |
| Report generation | PRD-07 | Structured, adaptive |
| Research history | PRD-07 | Status, sources, rerun |
| Human review | PRD-07 | Review (edit/approve = future) |

## Module 8 — Workflow Automation (`WF`)

| Capability | PRD | Notes |
|---|---|---|
| Workflow management | [PRD-08](../prds/PRD-08-WORKFLOW-AUTOMATION.md) | Create/name/configure/activate |
| Triggers | PRD-08 | Manual/scheduled/event (Open Q11) |
| Steps | PRD-08 | AI gen, summarize, classify, extract, search, research, branch, output, notify (Open Q13) |
| Execution | PRD-08 | Async, ordered, intermediate state |
| Execution history & retry | PRD-08 | Visible failures, eligible retries |
| Reliability | PRD-08 | Isolation, idempotency, limits, versioning |

## Module 9 — Analytics & Usage (`AN`)

| Capability | PRD | Notes |
|---|---|---|
| Product usage analytics | [PRD-09](../prds/PRD-09-ANALYTICS-AND-USAGE.md) | Docs, storage, conversations, research, workflows |
| AI usage analytics | PRD-09 | Tokens, cost, latency, failures, per workspace |
| Operational analytics | PRD-09 | API/worker/queue/search/AI latency |
| Usage limits | PRD-09 | Limits TBD (Open Q14) |

## Module 10 — Integrations (`INT`)

| Capability | PRD | Notes |
|---|---|---|
| Infrastructure integrations | [PRD-10](../prds/PRD-10-INTEGRATIONS.md) | AI, search, storage, auth, email, observability |
| User-facing integrations | PRD-10 | Drive/Notion/Slack/etc. (future) |
| Integration lifecycle | PRD-10 | Connect, sync, revoke, failure handling |
| Integration security | PRD-10 | Secure creds, min scopes, no browser tokens |

## Module 11 — Administration, Security & Governance (`SEC`)

| Capability | PRD | Notes |
|---|---|---|
| Access control | [PRD-11](../prds/PRD-11-ADMINISTRATION-SECURITY-AND-GOVERNANCE.md) | Every protected access authorized |
| Audit logs | PRD-11 | Actor/action/resource/time/outcome |
| Data privacy | PRD-11 | Retention, deletion, export, provider handling |
| AI security | PRD-11 | Injection, unsafe tools, leakage, output validation |
| Operational controls | PRD-11 | Quotas, rate limits, monitoring |

## Module 12 — Notifications & Activity (`NOTIF`)

| Capability | PRD | Notes |
|---|---|---|
| Notification events | [PRD-12](../prds/PRD-12-NOTIFICATIONS-AND-ACTIVITY.md) | Invitations, processing, research, workflow, limits |
| Channels | PRD-12 | In-app, email |
| Notification management | PRD-12 | View/read/preferences/open resource |

---

## Capability → phase crosswalk

| Module | Phase(s) introduced |
|---|---|
| Auth | 1 |
| Workspaces | 1 |
| Knowledge Hub | 2 |
| Ingestion | 3 |
| Search & Retrieval | 4 |
| Assistant | 5 |
| Analytics (AI quality) | 6 |
| Research | 7 |
| Workflows | 8 |
| Integrations | 10 (infra earlier as needed) |
| Admin/Security | cross-cutting (hardening in 9) |
| Notifications | cross-cutting (explicit in 8–9) |
