# MindFlow AI — Product Scope

**Document Type:** Product Documentation
**Status:** Draft for Review
**Source of Truth:** [`MINDFLOW_PRODUCT_KNOWLEDGE.md`](./MINDFLOW_PRODUCT_KNOWLEDGE.md) §20, §21

This document separates what is **in scope**, **out of scope**, and **undecided** using the classification
vocabulary below. It does not invent decisions.

---

## Classification vocabulary

| Label | Meaning |
|---|---|
| **Initial release** | Confirmed intent for the first shippable product. |
| **Later release** | Planned for a subsequent phase, not the first. |
| **Future possibility** | Possible extension; not committed. |
| **Open decision** | Unresolved; see [`../planning/ASSUMPTIONS_AND_OPEN_QUESTIONS.md`](../planning/ASSUMPTIONS_AND_OPEN_QUESTIONS.md). |
| **Out of scope** | Explicitly excluded unless separately approved. |

---

## 1. In scope — by phase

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

Phases are sequenced, not sizes. See [`PRODUCT_ROADMAP.md`](./PRODUCT_ROADMAP.md).

---

## 2. Supported knowledge sources

**Initial:** PDF, DOCX, TXT, Markdown.
**Future:** web pages, images, scanned documents, presentations, spreadsheets, external-app content, manual notes.

A source type counts as "complete" only when its ingestion, processing, storage, retrieval, and lifecycle
behavior are all defined.

---

## 3. Out of scope — initial product

Unless separately approved:

- General-purpose social network.
- E-commerce platform.
- Generic AI chatbot without knowledge management.
- Full project-management replacement.
- Complete no-code automation competitor.
- Autonomous agents with unrestricted access to external systems.
- Real-time collaborative document editing.
- Enterprise SSO and complex compliance certifications.
- Dozens of third-party integrations.
- Complex multi-agent architecture before the core research workflow is validated.

---

## 4. Future possibilities (not committed)

Knowledge graph · advanced multi-agent orchestration · advanced visual workflow builder · real-time
collaboration · browser extension/web clipper · more external integrations · advanced document
understanding/OCR · enterprise SSO · advanced governance/compliance · team-level AI evaluation ·
knowledge recommendations · authorized cross-workspace knowledge discovery.

These are possibilities only; they are not initial-release requirements.

---

## 5. Open decisions affecting scope

The following materially change scope and remain unresolved (full analysis in the open-decisions doc):

| ID | Question | Scope impacted |
|---|---|---|
| Q1 | Individual-first vs. team model for the first release | Workspaces, roles, invitations |
| Q2 | Initial document size and file-count limits | Upload, ingestion, storage |
| Q3 | Folders **and** collections both in the first release | Knowledge Hub organization |
| Q4 | Automatic workspace-wide sharing vs. visibility controls | Permissions |
| Q5 | Assistant knowledge scopes in the first release | Assistant |
| Q6 | General-knowledge questions vs. workspace-grounded only | Assistant, retrieval |
| Q8 | Attaching files directly to a conversation | Assistant, Hub |
| Q11 | First workflow trigger types | Workflows |
| Q13 | Mandatory workflow steps for the first release | Workflows |
| Q14 | Initial usage limits | Analytics, quotas |
| Q15 | Data retention and deletion policies | Governance, all modules |
| Q16 | Essential initial integrations | Integrations |

Each is documented with options, trade-offs, impact, and whether approval is required. **Do not build
against an open decision without resolving it first.**

---

## 6. Scope discipline

- Do not promote a future possibility to an initial requirement because it is interesting.
- Do not add a capability to a PRD without a corresponding source-document basis or explicit approval.
- Every capability must have a clear user outcome (per source doc §24.6).
