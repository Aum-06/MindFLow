# PRD-06 — AI Knowledge Assistant

**Document Type:** Product Requirements Document
**Module:** 6 — AI Knowledge Assistant
**Prefix:** `ASSIST`
**Status:** Draft for Review
**Source of Truth:** [`../product/MINDFLOW_PRODUCT_KNOWLEDGE.md`](../product/MINDFLOW_PRODUCT_KNOWLEDGE.md) §9
**Related:** [PRD-05](./PRD-05-SEARCH-AND-RETRIEVAL.md), [PRD-03](./PRD-03-KNOWLEDGE-HUB.md), [PRD-11](./PRD-11-ADMINISTRATION-SECURITY-AND-GOVERNANCE.md)

---

## 1. Overview

The AI Knowledge Assistant is a conversational interface for asking questions about stored knowledge. It
retrieves relevant authorized content and generates **grounded** responses with **traceable citations**. It
is deliberately more than a general-purpose chatbot: its differentiator is answering questions over the
user's knowledge base with source traceability.

## 2. Problem statement

Users cannot read every document to find an answer. They need to ask questions in natural language, get
answers grounded in their own content, and verify those answers by inspecting sources — without the
assistant inventing facts or citations.

## 3. Goals

- Conversational question-answering over authorized knowledge.
- Retrieval-augmented generation using the shared retrieval system (PRD-05).
- Streaming responses.
- Real, resolvable citations; explicit uncertainty when evidence is insufficient.
- Manageable conversation history and feedback.

## 4. Non-goals

- Multi-step external research (owned by PRD-07).
- Owning retrieval/ranking (PRD-05) or ingestion (PRD-04).
- Being a general assistant for arbitrary tasks unrelated to the knowledge base (see Q6).

## 5. Target users and personas

Individual Knowledge Worker, Researcher/Analyst, Team Member. See
[`../product/USER_PERSONAS.md`](../product/USER_PERSONAS.md).

## 6. User stories

- As a user, I can start a conversation and ask a question.
- As a user, I can choose the knowledge scope for my conversation.
- As a user, I receive an answer progressively as it is generated.
- As a user, I can inspect citations that point to the exact source.
- As a user, I can ask follow-up questions in context.
- As a user, I can give feedback on a response.

## 7. Functional requirements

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

## 8. Business rules

- Answers grounded in internal knowledge **must** cite real sources; fabrication is prohibited (ASSIST-007).
- If retrieval cannot support an answer, uncertainty is stated — the assistant does not guess (ASSIST-008).
- Conversations are workspace-scoped and owned by a user (PRD-02); permissions are enforced on retrieval
  (ASSIST-012).
- Conversation history must not introduce unrelated or unauthorized context (ASSIST-009).
- Retrieved documents are untrusted input (ASSIST-014).

## 9. User journeys and workflows

**Ask:** open assistant → new conversation → select scope → ask → streamed answer → inspect citations →
follow-up → feedback. (Source §16.3.)
**Grounding (internal):** question → scope → shared retrieval (PRD-05) → ranked passages → context →
generation → citation mapping → response.

## 10. Permissions and authorization expectations

- A user can read/modify only their own conversations (or shared conversations where enabled, per PRD-02).
- Retrieval is executed **as the user**; the model never widens access.
- Citations only reference content the user is authorized to see.
- Conversation scope cannot include collections/documents outside the user's workspace.

## 11. States and lifecycle behavior

Conversation: created → active → (renamed) → deleted. Message: user → generating → complete / failed.
Streaming has an in-progress state; failures surface a retry. Selected scope is persisted with the conversation.

## 12. Error and edge-case handling

- No supporting evidence → assistant states it cannot answer from the knowledge base (ASSIST-008).
- Retrieval or model provider failure → clear error, retry where appropriate (see Q20).
- Citation cannot be resolved → the answer must not present it as a citation (ASSIST-007).
- Prompt-injection attempt in a document → ignored as instructions (ASSIST-014).
- Very long conversation → history is summarized/truncated safely without leaking unauthorized context.

## 13. Dependencies on other modules

| Depends on | Why |
|---|---|
| PRD-05 Search & Retrieval | Shared retrieval for grounding. |
| PRD-03 Knowledge Hub | Documents/collections as scopes. |
| PRD-04 Ingestion | Only completed documents are retrievable. |
| PRD-02 Workspaces | Authorization context. |
| PRD-11 Security | Injection resistance, output validation, privacy. |
| PRD-09 Analytics | AI usage/token/cost, evaluation. |

## 14. Functional acceptance criteria

- A user can ask a question about an uploaded document and receive a grounded answer with a citation
  pointing to a real page/section.
- With no relevant content, the assistant states it cannot find an answer rather than guessing.
- Citations never point to a non-existent source (verified by resolving every citation).
- A follow-up question uses conversation context without pulling unauthorized content.
- Feedback can be submitted and is stored.
- A prompt-injection string embedded in a document does not change assistant behavior.

## 15. Non-functional requirements

- Time-to-first-token and completion time are measured (targets set after baseline — not guessed).
- Streaming is progressive where the provider supports it.
- Retrieval quality and citation correctness are evaluated (PRD-09/PRD-11).
- Context construction is bounded in size.

## 16. Analytics and observability requirements

- Events: `conversation_created`, `question_submitted`, `answer_streamed`, `feedback_submitted`.
- AI traces (prediction, retrieval, generation, citation mapping) recorded in the AI observability platform
  (PRD-11) — not duplicated across systems.
- Token usage/cost recorded (PRD-09). No document contents or private prompts captured by default.

## 17. Security and privacy considerations

- Permissions enforced on retrieval, not on the client or the model.
- Retrieved content untrusted; injection resisted (ASSIST-014, PRD-11).
- No exposure of hidden prompts/credentials/internal instructions (ASSIST-013).
- Conversation data handling follows retention/privacy policy (Q15).

## 18. MVP scope

Conversations, scope selection, RAG answers, streaming, citations, history, and feedback (ASSIST-001…015).
Exact scopes (Q5), citation format (Q7), general-knowledge behavior (Q6), and attachments (Q8) are
resolved before/at Phase 5.

## 19. Future enhancements

- Rich citation previews and side-by-side source reading.
- Multi-document synthesis within a single answer.
- Conversation sharing (per Q19).

## 20. Open questions and assumptions

| ID | Question | Impact | Approval |
|---|---|---|---|
| Q5 | First supported knowledge scopes? | Scope-selection UI and retrieval scoping. | Required |
| Q6 | General-knowledge questions allowed? | Grounding behavior and answer framing. | Required |
| Q7 | Citation format and preview behavior? | Answer UI and source UX. | Required |
| Q8 | Attach files directly to a conversation? | Upload path; may bypass the Hub. | Required |

**Assumption:** The assistant's default mode is workspace-grounded; general-knowledge answers (if enabled)
are clearly distinguished from source-backed answers.
