# PRD-06 — AI Knowledge Assistant

Draft for review · [Decision register](../../planning/ASSUMPTIONS_AND_OPEN_QUESTIONS.md) · Q5, Q6, Q7, Q8

## First release

Conversations, scope selection, RAG answers, streaming, citations, history, and feedback (ASSIST-001…015).
The first release supports whole-workspace, single-document and collection scopes (Q5). Citation format
(Q7), general-knowledge behavior (Q6), and attachments (Q8) remain open.

## Requirements

| ID | Requirement | Class |
|---|---|---|
| ASSIST-001 | Users can start, continue, rename, and delete conversations, and create new ones. | Confirmed |
| ASSIST-002 | Users can view conversation history and message history. | Confirmed |
| ASSIST-003 | Users can select the knowledge scope for a conversation: the whole workspace, a single document, or a collection. | Confirmed (Q5) |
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
| ASSIST-016 | First-release scopes are whole workspace, single document, and a collection. | Decided (Q5) |
| ASSIST-017 | Whether the assistant answers general-knowledge questions is open. | Open (Q6) |
| ASSIST-018 | Citation format and source-preview behavior is open. | Open (Q7) |
| ASSIST-019 | Attaching files directly to a conversation (without adding to the Hub first) is open. | Open (Q8) |

## Rules

- Answers grounded in internal knowledge **must** cite real sources; fabrication is prohibited (ASSIST-007).
- If retrieval cannot support an answer, uncertainty is stated — the assistant does not guess (ASSIST-008).
- Conversations are workspace-scoped and owned by a user (PRD-02); permissions are enforced on retrieval
  (ASSIST-012).
- The selected scope narrows retrieval within the authorized workspace; it does not grant access (Q5, PRD-05).
- Conversation history must not introduce unrelated or unauthorized context (ASSIST-009).
- Retrieved documents are untrusted input (ASSIST-014).

## Acceptance cases

- A user can ask a question about an uploaded document and receive a grounded answer with a citation
  pointing to a real page/section.
- With no relevant content, the assistant states it cannot find an answer rather than guessing.
- Citations never point to a non-existent source (verified by resolving every citation).
- A follow-up question uses conversation context without pulling unauthorized content.
- Feedback can be submitted and is stored.
- A prompt-injection string embedded in a document does not change assistant behavior.

## Security and privacy

- Permissions enforced on retrieval, not on the client or the model.
- Retrieved content untrusted; injection resisted (ASSIST-014, PRD-11).
- No exposure of hidden prompts/credentials/internal instructions (ASSIST-013).
- Conversation data handling follows retention/privacy policy (Q15).
