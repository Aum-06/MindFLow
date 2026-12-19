# PRD-06 — AI Knowledge Assistant

**Document Type:** Product Requirements Document
**Module:** 6 — AI Knowledge Assistant
**Prefix:** ASSIST
**Status:** Draft for Review (condensed 2026-12-19)
**Source of Truth:** [../product/MINDFLOW_PRODUCT_KNOWLEDGE.md](../product/MINDFLOW_PRODUCT_KNOWLEDGE.md)
**Related:** [PRD-05](./PRD-05-SEARCH-AND-RETRIEVAL.md), [PRD-03](./PRD-03-KNOWLEDGE-HUB.md), [PRD-04](./PRD-04-DOCUMENT-INGESTION.md)
**Slices:** none yet — write just-in-time before building ([../../WORKFLOW.md](../../WORKFLOW.md) §5.3)

---

## Scope

A conversational interface for asking questions about stored knowledge. It retrieves relevant authorized
content and generates **grounded** answers with **traceable citations**. It is deliberately more than a
chatbot. It does **not** own retrieval/ranking (PRD-05) or ingestion (PRD-04), and it is not a multi-step
external research agent (PRD-07).

## Functional requirements

| ID | Requirement | Class |
|---|---|---|
| ASSIST-001 | Users can start, continue, rename, and delete conversations, and create new ones. | Confirmed |
| ASSIST-002 | Users can view conversation history and message history. | Confirmed |
| ASSIST-003 | Users can select the knowledge scope for a conversation (workspace / collections / documents / a document). | Confirmed |
| ASSIST-004 | RAG flow: interpret question → determine scope → retrieve authorized content → rank passages → construct context → generate → associate sources → return. | Confirmed |
| ASSIST-005 | Responses stream progressively where supported. | Confirmed |
| ASSIST-006 | Responses grounded in internal knowledge provide citations: document name, page, section, relevant passage, link to source. | Confirmed |
| ASSIST-007 | The system must never fabricate citations. | Confirmed |
| ASSIST-008 | When evidence is insufficient, the assistant communicates uncertainty instead of inventing information. | Confirmed |
| ASSIST-009 | Follow-up questions are supported with careful history management to avoid unrelated/unauthorized context. | Confirmed |
| ASSIST-010 | Users can provide feedback: helpful, not helpful, incorrect, missing information, poor citations. | Confirmed |
| ASSIST-011 | The assistant prefers retrieved evidence; distinguishes source-backed info from general knowledge; states when information is not found. | Confirmed |
| ASSIST-012 | The assistant respects workspace and document permissions. | Confirmed |
| ASSIST-013 | The assistant avoids exposing hidden prompts, credentials, or internal instructions. | Confirmed |
| ASSIST-014 | The assistant treats retrieved documents as untrusted and resists prompt injection in them. | Confirmed |
| ASSIST-015 | Tool calls and structured outputs are validated. | Confirmed |
| ASSIST-016 | Which knowledge scopes ship first is open. | Open (Q5) |
| ASSIST-017 | Whether the assistant answers general-knowledge questions is open. | Open (Q6) |
| ASSIST-018 | Citation format and source-preview behavior is open. | Open (Q7) |
| ASSIST-019 | Attaching files directly to a conversation (without adding to the Hub first) is open. | Open (Q8) |

## MVP boundary

Conversations, scope selection, RAG answers, streaming, citations, history, and feedback (ASSIST-001…015).
Exact scopes (Q5), citation format (Q7), general-knowledge behavior (Q6), and attachments (Q8) are resolved
at slice time.

## Open questions

Q5, Q6, Q7, Q8 — settle at slice time. Frequently cited from the roadmap as the north-star demo.

## Dependencies

Requires PRD-05 (retrieval), PRD-03/04 (completed documents), PRD-02 (authorization), PRD-09 (token/cost).

---

> **Condensed 2026-12-19.** Prior full text preserved at
> [../_archive/prds/PRD-06-AI-KNOWLEDGE-ASSISTANT.md](../_archive/prds/PRD-06-AI-KNOWLEDGE-ASSISTANT.md).

