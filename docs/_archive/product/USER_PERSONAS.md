# MindFlow AI — User Personas

**Document Type:** Product Documentation
**Status:** Draft for Review
**Source of Truth:** [`MINDFLOW_PRODUCT_KNOWLEDGE.md`](./MINDFLOW_PRODUCT_KNOWLEDGE.md) §2

> These personas are **product-design assumptions** to be validated with real users — not established
> market research. Treat them as hypotheses.

---

## Persona 1 — Individual Knowledge Worker

**Who:** A professional who works with large volumes of documents, reports, notes, and reference material.

**Needs**
- Store and organize documents.
- Search across documents.
- Ask questions about personal knowledge.
- Generate summaries and reports.
- Avoid repeatedly reading long documents.

**Pain today:** Information is spread across drives and apps; re-reading is unavoidable; nothing connects
notes to sources.

**Relevant modules:** Knowledge Hub, Ingestion, Search, Assistant.

---

## Persona 2 — Researcher / Analyst

**Who:** A user who investigates topics using internal and external information.

**Needs**
- Research complex topics.
- Search across multiple sources.
- Compare information and identify supporting evidence.
- Generate structured research reports.
- Preserve source references.

**Pain today:** Manual gathering and cross-checking; hard to keep evidence traceable; risk of unsupported claims.

**Relevant modules:** Search, Research Agent, Assistant, Knowledge Hub.

---

## Persona 3 — Team Member

**Who:** A person working within a shared workspace.

**Needs**
- Access shared knowledge.
- Collaborate through shared resources.
- Ask questions about team knowledge.
- Follow workspace permissions.
- Reuse research and automation workflows.

**Pain today:** Knowledge is siloed per person; onboarding requires tribal knowledge; permissions are unclear.

**Relevant modules:** Workspaces, Knowledge Hub, Assistant, Research, Workflows.

---

## Persona 4 — Workspace Administrator

**Who:** A person responsible for managing a workspace.

**Needs**
- Manage members and roles.
- Control access to resources.
- Configure workspace settings.
- Monitor usage.
- Review activity and audit records.

**Pain today:** No visibility into who can see what; usage and activity are opaque; governance is manual.

**Relevant modules:** Workspaces, Analytics, Administration/Security/Governance, Notifications.

---

## Persona-to-module matrix

| Persona | Auth | Workspaces | Hub | Ingest | Search | Assistant | Research | Workflows | Analytics | Admin/Sec |
|---|---|---|---|---|---|---|---|---|---|---|
| Individual Knowledge Worker | ● | ● | ● | ● | ● | ● | ○ | ○ | ○ | ○ |
| Researcher / Analyst | ● | ● | ● | ● | ● | ● | ● | ○ | ○ | ○ |
| Team Member | ● | ● | ● | ● | ● | ● | ● | ● | ○ | ○ |
| Workspace Administrator | ● | ● | ○ | ○ | ○ | ○ | ○ | ○ | ● | ● |

● primary  ○ secondary

---

## Open questions affecting personas

- Whether the first release targets individual users, small teams, or both (affects which personas are
  primary). Tracked as **Open Decision Q1**.
- The level of collaboration required in the first release (persona 3 depth). Tracked as **Open Decision Q19**.
