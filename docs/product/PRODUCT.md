# MindFlow AI — Product

**Document Type:** Product Documentation (consolidated)
**Status:** Draft for Review
**Source of Truth:** [`MINDFLOW_PRODUCT_KNOWLEDGE.md`](./MINDFLOW_PRODUCT_KNOWLEDGE.md) (primary; do not edit without approval)

> **Consolidated 2026-12-09.** This single file replaces the former `PROJECT_OVERVIEW.md`,
> `PRODUCT_VISION.md`, `PRODUCT_SCOPE.md`, `FEATURE_CATALOG.md`, `USER_PERSONAS.md`, `USER_JOURNEYS.md`,
> and `PRODUCT_ROADMAP.md`. The originals are preserved in [`../_archive/product/`](../_archive/product/)
> if more detail is ever needed. One product home reduces the cost of keeping documents in sync. Product
> docs stay **technology-agnostic**; technical detail lives in [`../architecture/`](../architecture/).
> Module dependencies and risks live in [`../planning/`](../planning/).

---

## 1. Overview

### 1.1 What MindFlow AI is

An AI-powered knowledge management, research, and workflow automation platform. It gives individuals and
teams one environment to collect information, organize knowledge, retrieve relevant material, interact
with knowledge through AI, conduct research, and automate knowledge-intensive tasks.

It is deliberately **not** only a document store and **not** only a chatbot. It combines knowledge
management · document ingestion and processing · semantic/hybrid retrieval · grounded AI assistance ·
AI-assisted research · workflow automation · analytics · external integrations.

Lifecycle: **Collect → Organize → Process → Retrieve → Understand → Research → Act → Automate.**

### 1.2 The problem

Professionals and teams work with information scattered across documents, PDFs, websites, notes, and
applications. Finding relevant information, understanding large volumes, connecting sources, and turning
it into useful output is slow and repetitive. Existing tools solve only part of this — storage without
intelligence, or chat without grounding in the user's own knowledge.

### 1.3 The central idea

> **MindFlow AI turns scattered information into organized, searchable, understandable, and actionable
> knowledge.**

Its foundation is a well-organized, permission-aware **Knowledge Hub**. Its intelligence comes from
**shared search and retrieval**, grounded **AI assistance**, and **research**. Its automation turns
repeatable knowledge operations into controlled, observable **workflows**.

### 1.4 Core principles

1. **Centralized** — bring information from many sources into one workspace.
2. **Organized** — structure information; don't accumulate files.
3. **Grounded** — AI answers retrieve real source material and cite it; never fabricate citations.
4. **User control** — outputs are reviewable; consequential actions require authorization.
5. **Asynchronous** — heavy work runs in the background with visible state.
6. **Secure** — workspace isolation and server-side authorization are non-negotiable.
7. **Extensible** — providers, sources, integrations, and automation grow over time.

### 1.5 Modules

| # | Module | Purpose | Prefix |
|---|---|---|---|
| 1 | Authentication & User Management | Identity, sessions, profiles, account lifecycle | `AUTH` |
| 2 | Workspace & Collaboration | Organizational + security boundary; membership and roles | `WS` |
| 3 | Knowledge Hub | Upload, organize, browse, preview, manage knowledge | `KH` |
| 4 | Document Ingestion & Processing | Turn files into searchable, AI-consumable knowledge | `ING` |
| 5 | Search & Retrieval | Shared discovery for Hub, Assistant, and Research | `SRCH` |
| 6 | AI Knowledge Assistant | Grounded, cited answers over authorized knowledge | `ASSIST` |
| 7 | AI Research Agent | Multi-step internal + external research → reports | `RES` |
| 8 | Workflow Automation | Reusable, observable automation of knowledge tasks | `WF` |
| 9 | Analytics & Usage | Product usage, AI consumption, operational health | `AN` |
| 10 | Integrations | Connect external services and data sources | `INT` |
| 11 | Administration, Security & Governance | Access control, audit, privacy, AI safety | `SEC` |
| 12 | Notifications & Activity | Inform users about important events | `NOTIF` |

Full requirements: [`../prds/`](../prds/).

### 1.6 Capability architecture (conceptual)

```
        Identity (Auth)  ──┐
                            ├──► Workspace / membership / roles (authorization boundary)
                            │
   Knowledge Hub ──► Ingestion ──► Search & Retrieval (shared, workspace-scoped)
        │                              │
        │                              ├──► AI Assistant (grounded + cited)
        │                              ├──► Research Agent (+ external sources)
        │                              └──► Workflow Automation (orchestrates the above)
        │
        └──► Analytics · Notifications · Integrations · Administration/Security (cross-cutting)
```

---

## 2. Vision and mission

### 2.1 Vision statement

> To create an intelligent workspace that transforms scattered information into organized, searchable,
> actionable knowledge.

MindFlow AI should become a central environment where individuals and teams interact with their
information, discover insights, perform research, and automate repetitive knowledge work.

### 2.2 Mission

Reduce the time and effort required to manage information, find answers, conduct research, and complete
repetitive knowledge-intensive tasks — by combining structured knowledge management with grounded AI.

### 2.3 What makes it different

- **Knowledge-first, not chat-first.** The Knowledge Hub is the foundation; AI is grounded in it.
- **One retrieval system, many consumers.** Search is implemented once and reused by Hub, Assistant, and Research.
- **Traceable intelligence.** Every grounded answer and research finding points to its source.
- **Automation with guardrails.** Workflows are reusable, observable, bounded, and reviewable.
- **A coherent system, not a bundle of tools.** Each module strengthens the others.

### 2.4 What the vision is not

- Not "a better file uploader" · not "a chatbot pointed at your PDFs".
- Not an unrestricted autonomous agent platform.
- Not a general automation or project-management replacement.

### 2.5 How we will know the vision is being realized

- Users build an organized library and find relevant information reliably.
- Answers are grounded, cited, trusted; uncertainty is acknowledged, not hidden.
- Research produces evidence-supported, reviewable reports.
- Workflows reliably automate repeated knowledge tasks.
- Workspace boundaries hold; critical operations are observable.

Numeric targets are set later, once an initial user group, workload, and baseline exist.

---

## 3. Scope

Classification vocabulary: **Initial release** (confirmed first product) · **Later release** (subsequent
phase) · **Future possibility** (not committed) · **Open decision** (see
[`OPEN_QUESTIONS`](../planning/ASSUMPTIONS_AND_OPEN_QUESTIONS.md)) · **Out of scope** (excluded unless
separately approved).

### 3.1 In scope — by phase

| Phase | Name | Scope |
|---|---|---|
| 1 | Product Foundation | App foundation, authentication, user profile, workspace creation, membership, basic roles/authorization |
| 2 | Knowledge Hub | Upload, listing, metadata, folder/collection organization, tags, preview, deletion |
| 3 | Document Processing | File validation, text extraction, normalization, chunking, embeddings, status, failure handling, reprocessing |
| 4 | Search & Retrieval | Basic search, full-text, semantic, hybrid, metadata filters, workspace-scoped retrieval |
| 5 | AI Knowledge Assistant | Conversations, scope selection, RAG answers, streaming, citations, history, feedback |
| 6 | AI Quality & Observability | Retrieval + citation evaluation, AI traces, token/cost tracking, error monitoring, usage visibility |
| 7 | AI Research Agent | Initiation, planning, internal search, external web search, source collection, synthesis, reports, history |
| 8 | Workflow Automation | Creation, manual + selected event triggers, AI steps, conditional steps, async execution, history, retry/failure |
| 9 | Production Readiness | Security hardening, rate limits, quotas, retention/deletion, audit logs, backup/recovery, perf testing, dashboards, deploy/rollback |

Phases are sequenced, not sizes.

### 3.2 Supported knowledge sources

**Initial:** PDF, DOCX, TXT, Markdown.
**Future:** web pages, images, scanned documents, presentations, spreadsheets, external-app content, manual notes.

A source type counts as "complete" only when its ingestion, processing, storage, retrieval, and lifecycle
behavior are all defined.

### 3.3 Out of scope — initial product

Unless separately approved: general-purpose social network · e-commerce platform · generic AI chatbot
without knowledge management · full project-management replacement · complete no-code automation
competitor · autonomous agents with unrestricted access to external systems · real-time collaborative
document editing · enterprise SSO and complex compliance certifications · dozens of third-party
integrations · complex multi-agent architecture before the core research workflow is validated.

### 3.4 Future possibilities (not committed)

Knowledge graph · advanced multi-agent orchestration · advanced visual workflow builder · real-time
collaboration · browser extension/web clipper · more external integrations · advanced document
understanding/OCR · enterprise SSO · advanced governance/compliance · team-level AI evaluation · knowledge
recommendations · authorized cross-workspace knowledge discovery.

### 3.5 Scope discipline

- Do not promote a future possibility to an initial requirement because it is interesting.
- Do not add a capability to a PRD without a source-document basis or explicit approval.
- Every capability must have a clear user outcome.

---

## 4. Personas

> These are **product-design assumptions** to be validated with real users — hypotheses, not market research.

**Persona 1 — Individual Knowledge Worker.** Works with large volumes of documents, reports, notes,
reference material. Needs: store/organize; search across documents; ask questions of personal knowledge;
generate summaries/reports; stop re-reading long documents. Relevant modules: Hub, Ingestion, Search, Assistant.

**Persona 2 — Researcher / Analyst.** Investigates topics using internal and external information. Needs:
research complex topics; search across sources; compare and find supporting evidence; produce structured
reports; preserve source references. Relevant modules: Search, Research, Assistant, Hub.

**Persona 3 — Team Member.** Works within a shared workspace. Needs: access shared knowledge; collaborate
via shared resources; ask questions of team knowledge; follow permissions; reuse research/workflows.
Relevant modules: Workspaces, Hub, Assistant, Research, Workflows.

**Persona 4 — Workspace Administrator.** Manages a workspace. Needs: manage members/roles; control resource
access; configure settings; monitor usage; review activity/audit. Relevant modules: Workspaces, Analytics,
Admin/Security, Notifications.

| Persona | Auth | Workspaces | Hub | Ingest | Search | Assistant | Research | Workflows | Analytics | Admin/Sec |
|---|---|---|---|---|---|---|---|---|---|---|
| Individual Knowledge Worker | ● | ● | ● | ● | ● | ● | ○ | ○ | ○ | ○ |
| Researcher / Analyst | ● | ● | ● | ● | ● | ● | ● | ○ | ○ | ○ |
| Team Member | ● | ● | ● | ● | ● | ● | ● | ● | ○ | ○ |
| Workspace Administrator | ● | ● | ○ | ○ | ○ | ○ | ○ | ○ | ● | ● |

● primary  ○ secondary

Open questions affecting personas: Q1 (individual vs team — which personas are primary), Q19 (collaboration
depth for persona 3).

---

## 5. User journeys

Cross-module journeys; each maps to requirements in [`../prds/`](../prds/).

**Journey 1 — First-time user.** Persona: Individual Knowledge Worker / new user. Goal: zero → grounded,
cited answer. Visit → create account → onboarding → create/join workspace → enter workspace → upload
document → async processing → see it in Hub → open Assistant → ask a question → cited answer.
*Requirements:* AUTH-*, WS-*, KH-*, ING-*, SRCH-*, ASSIST-*. *Success signal:* reaches a cited answer
without external help.

**Journey 2 — Knowledge management.** Persona: Individual Knowledge Worker / Researcher. Goal: an
organized, retrievable library. Open Hub → upload multiple → organize into folders/collections → assign
tags → search → preview → ask questions of selected knowledge. *Requirements:* KH-*, ING-*, SRCH-*, ASSIST-*.

**Journey 3 — AI Assistant.** Persona: Individual Knowledge Worker / Team Member. Goal: grounded answer +
sources. Open Assistant → create conversation → select scope → ask → retrieve → streamed answer → review
citations → follow-ups → feedback. *Requirements:* ASSIST-*, SRCH-*. *Key constraint:* citations resolve to
real sources; no fabrication.

**Journey 4 — Research.** Persona: Researcher / Analyst. Goal: evidence-supported report. Open Research →
submit question → define scope → plan → internal search → external search (if enabled) → evaluate →
identify gaps → synthesize → generate report → review references → save/export where supported.
*Requirements:* RES-*, SRCH-*. *Key constraints:* bounded execution; sources preserved; no fabricated
URLs/evidence.

**Journey 5 — Workflow automation.** Persona: Team Member / Researcher. Goal: automate a repeated task.
Open Workflows → create → select trigger → configure steps → save/activate → start or await trigger →
async execution → view status → review output → inspect failures / retry. *Requirements:* WF-*, NOTIF-*.
*Key constraints:* isolation; no duplicate side effects on retry; visible failures.

**Journey 6 — Team collaboration.** Persona: Workspace Administrator / Team Member. Goal: a governed
shared workspace. Owner creates workspace → invites members → members accept → admin assigns roles →
members upload/organize shared knowledge → authorized use → create research/workflows per permissions →
admins review membership/activity. *Requirements:* WS-*, AUTH-*, SEC-*, NOTIF-*.

| Journey | Earliest demonstrable phase |
|---|---|
| First-time user | 2–5 (needs upload + Assistant for the cited answer) |
| Knowledge management | 2 |
| AI Assistant | 5 |
| Research | 7 |
| Workflow automation | 8 |
| Team collaboration | 1 (basic) → later phases add shared resources |

Open questions affecting journeys: Q5 (scope selection, J3), Q10 (plan approval, J4), Q11/Q13 (workflow
triggers/steps, J5), Q8 (conversation attachments, J1/J3).

---

## 6. Roadmap

Built incrementally; phases describe **sequence and intent, not duration**. No dates or effort estimates
are committed in product documentation.

| Phase | Outcome | Primary PRDs | Open decisions blocking detail |
|---|---|---|---|
| 1 — Product Foundation | A user can securely create an account and operate within a workspace; isolation enforced | PRD-01, PRD-02 | Q1, Q16 |
| 2 — Knowledge Hub | Users build and manage an organized library | PRD-03 | Q2, Q3, Q4 |
| 3 — Document Processing | Documents become reliably searchable and AI-usable | PRD-04 | Q2 (+ embedding provider) |
| 4 — Search & Retrieval | Users find relevant information reliably | PRD-05 | — |
| 5 — AI Knowledge Assistant | Grounded, cited answers over stored knowledge | PRD-06 | Q5, Q6, Q7, Q8 |
| 6 — AI Quality & Observability | The AI system becomes measurable and improvable | PRD-06, PRD-09 | — |
| 7 — AI Research Agent | Source-supported research reports | PRD-07 | Q9, Q10, Q20 |
| 8 — Workflow Automation | Repeatable knowledge activities are automated | PRD-08, PRD-12 | Q11, Q12, Q13 |
| 9 — Production Readiness | The platform is hardenable and governable | PRD-11, PRD-09 | Q14, Q15, Q17, Q18 |

**Dependency chain**

```
Phase 1 (Foundation)
   └─► Phase 2 (Knowledge Hub) ──► Phase 3 (Ingestion) ──► Phase 4 (Search)
                                                              └─► Phase 5 (Assistant)
                                                                    └─► Phase 6 (AI Quality)
                                                                          └─► Phase 7 (Research)
                                                                                └─► Phase 8 (Workflows)
Phase 9 hardens everything; some items begin earlier as cross-cutting concerns.
```

**Phase readiness (delivery gates).** Before a phase begins, its blocking open decisions must be resolved
(column above). Key sequencing guidance: build **workspace isolation** and **ingestion idempotency** early
(highest cost to retrofit); implement **one retrieval path** and reuse it; introduce **AI evaluation with
the Assistant**, not after; keep the end-to-end slice (upload → ask → cited answer) as the north-star demo.

**Milestones (gates, not estimates):** M1 authenticated user in an isolated workspace · M2 organized
library · M3 searchable knowledge engine · M4 reliable search · M5 grounded cited Q&A *(first full e2e
demo)* · M6 measurable AI quality · M7 structured research reports · M8 observable automation · M9
hardened platform.

---

## 7. Feature catalog

Navigation/completeness index by module (does not replace the PRDs).

| Module | Key capabilities | PRD |
|---|---|---|
| 1 Auth (`AUTH`) | Registration, login/logout/sessions, profile, account management, onboarding | [PRD-01](../prds/PRD-01-AUTH-AND-USER-MANAGEMENT.md) |
| 2 Workspaces (`WS`) | Creation/switching, settings, invitations, RBAC, resource-level perms (designed-for), collaboration | [PRD-02](../prds/PRD-02-WORKSPACES-AND-COLLABORATION.md) |
| 3 Knowledge Hub (`KH`) | Upload, library browse/search/filter, folders, collections, tags, preview, lifecycle | [PRD-03](../prds/PRD-03-KNOWLEDGE-HUB.md) |
| 4 Ingestion (`ING`) | Validation, text extraction, normalization, chunking, embeddings, failure handling, reprocessing | [PRD-04](../prds/PRD-04-DOCUMENT-INGESTION.md) |
| 5 Search (`SRCH`) | Basic, full-text, semantic, hybrid, filtered, result metadata | [PRD-05](../prds/PRD-05-SEARCH-AND-RETRIEVAL.md) |
| 6 Assistant (`ASSIST`) | Conversations, scope selection, RAG, streaming, citations, follow-ups, feedback, guardrails | [PRD-06](../prds/PRD-06-AI-KNOWLEDGE-ASSISTANT.md) |
| 7 Research (`RES`) | Initiation, planning, internal/external search, multi-step execution, verification, reports, history, review | [PRD-07](../prds/PRD-07-AI-RESEARCH-AGENT.md) |
| 8 Workflows (`WF`) | Management, triggers, steps, execution, history/retry, reliability | [PRD-08](../prds/PRD-08-WORKFLOW-AUTOMATION.md) |
| 9 Analytics (`AN`) | Product usage, AI usage, operational, usage limits | [PRD-09](../prds/PRD-09-ANALYTICS-AND-USAGE.md) |
| 10 Integrations (`INT`) | Infrastructure, user-facing (future), lifecycle, security | [PRD-10](../prds/PRD-10-INTEGRATIONS.md) |
| 11 Admin/Security (`SEC`) | Access control, audit logs, data privacy, AI security, operational controls | [PRD-11](../prds/PRD-11-ADMINISTRATION-SECURITY-AND-GOVERNANCE.md) |
| 12 Notifications (`NOTIF`) | Events, channels, management | [PRD-12](../prds/PRD-12-NOTIFICATIONS-AND-ACTIVITY.md) |

**Capability → phase crosswalk:** Auth 1 · Workspaces 1 · Hub 2 · Ingestion 3 · Search 4 · Assistant 5 ·
Analytics (AI quality) 6 · Research 7 · Workflows 8 · Integrations 10 (infra earlier as needed) ·
Admin/Security cross-cutting (hardening in 9) · Notifications cross-cutting (explicit in 8–9).

---

## 8. Status

**Phase: Product Foundation (Phase 1) beginning.** Product knowledge, architecture baseline, and PRD-01
specification are documented; auth implementation has not begun. Open decisions are tracked in
[`../planning/ASSUMPTIONS_AND_OPEN_QUESTIONS.md`](../planning/ASSUMPTIONS_AND_OPEN_QUESTIONS.md).
