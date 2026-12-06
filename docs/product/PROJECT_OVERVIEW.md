# MindFlow AI — Project Overview

**Document Type:** Product Documentation
**Status:** Draft for Review
**Source of Truth:** [`MINDFLOW_PRODUCT_KNOWLEDGE.md`](./MINDFLOW_PRODUCT_KNOWLEDGE.md)

---

## 1. What MindFlow AI is

MindFlow AI is an AI-powered knowledge management, research, and workflow automation platform. It gives
individuals and teams one environment to collect information, organize knowledge, retrieve relevant
material, interact with knowledge through AI, conduct research, and automate knowledge-intensive tasks.

It is deliberately **not** only a document store and **not** only a chatbot. It combines:

1. Knowledge management.
2. Document ingestion and processing.
3. Semantic and hybrid retrieval.
4. AI-powered knowledge assistance.
5. AI-assisted research.
6. Workflow automation.
7. Knowledge and operational analytics.
8. External integrations.

The information lifecycle it supports:

**Collect → Organize → Process → Retrieve → Understand → Research → Act → Automate**

## 2. The problem

Professionals and teams work with information scattered across documents, PDFs, websites, notes, and
applications. Finding relevant information, understanding large volumes of content, connecting sources,
and turning it into useful output is slow and repetitive. Existing tools solve only part of this —
storage without intelligence, or chat without grounding in the user's own knowledge.

## 3. The product's central idea

> **MindFlow AI turns scattered information into organized, searchable, understandable, and actionable
> knowledge.**

Its foundation is a well-organized, permission-aware **Knowledge Hub**. Its intelligence comes from
**shared search and retrieval**, grounded **AI assistance**, and **research**. Its automation turns
repeatable knowledge operations into controlled, observable **workflows**. Its value comes from connecting
these into one coherent system rather than unrelated tools.

## 4. Core principles

1. **Centralized** — bring information from many sources into one workspace.
2. **Organized** — structure information, don't accumulate files.
3. **Grounded** — AI answers retrieve source material and cite it.
4. **User control** — AI answers, reports, and actions are reviewable; nothing consequential happens silently.
5. **Asynchronous** — processing, research, and workflows run independently of user requests.
6. **Secure** — isolation, authorization, secure file access, and privacy are fundamental.
7. **Extensible** — providers, sources, integrations, and automation grow over time.

## 5. Modules

| # | Module | Purpose |
|---|---|---|
| 1 | Authentication & User Management | Identity, sessions, profiles, account lifecycle |
| 2 | Workspace & Collaboration | Organizational + security boundary; membership and roles |
| 3 | Knowledge Hub | Upload, organize, browse, preview, manage knowledge |
| 4 | Document Ingestion & Processing | Turn files into searchable, AI-consumable knowledge |
| 5 | Search & Retrieval | Shared discovery for Hub, Assistant, and Research |
| 6 | AI Knowledge Assistant | Grounded, cited answers over authorized knowledge |
| 7 | AI Research Agent | Multi-step internal + external research → reports |
| 8 | Workflow Automation | Reusable, observable automation of knowledge tasks |
| 9 | Analytics & Usage | Product usage, AI consumption, operational health |
| 10 | Integrations | Connect external services and data sources |
| 11 | Administration, Security & Governance | Access control, audit, privacy, AI safety |
| 12 | Notifications & Activity | Inform users about important events |

Full module requirements: [`../prds/`](../prds/).

## 6. Architecture of capabilities (conceptual)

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

## 7. Target users

Individual knowledge workers, researchers/analysts, team members, and workspace administrators. See
[`USER_PERSONAS.md`](./USER_PERSONAS.md).

## 8. Delivery approach

Built incrementally across nine phases, from foundation → Knowledge Hub → ingestion → search → Assistant
→ AI quality → Research → Workflows → production readiness. See [`PRODUCT_ROADMAP.md`](./PRODUCT_ROADMAP.md)
and [`../planning/PRODUCT_DELIVERY_ROADMAP.md`](../planning/PRODUCT_DELIVERY_ROADMAP.md).

## 9. Technology (summary)

TypeScript monorepo: React/Vite frontend, Express API, separate BullMQ worker, Neon PostgreSQL + pgvector,
Redis, Cloudflare R2, application-owned authentication, Vercel AI SDK, LangGraph for research orchestration.
Full detail lives in
[`../architecture/TECH_STACK_AND_ENGINEERING.md`](../architecture/TECH_STACK_AND_ENGINEERING.md) — product
docs stay technology-agnostic.

## 10. What is explicitly out of scope (initial product)

A social network, e-commerce, a generic chatbot, a project-management replacement, a complete no-code
automation competitor, unrestricted autonomous agents, real-time collaborative editing, enterprise SSO,
dozens of integrations, or complex multi-agent architecture before the core research workflow is validated.

## 11. Current status

**Phase: Product Definition.** Product knowledge and architecture baseline are documented; implementation
has not begun. Several product decisions remain open and are tracked in
[`../planning/ASSUMPTIONS_AND_OPEN_QUESTIONS.md`](../planning/ASSUMPTIONS_AND_OPEN_QUESTIONS.md).
