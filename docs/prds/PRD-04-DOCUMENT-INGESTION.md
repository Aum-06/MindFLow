# PRD-04 — Document Ingestion and Processing

**Document Type:** Product Requirements Document
**Module:** 4 — Document Ingestion and Processing
**Prefix:** `ING`
**Status:** Draft for Review
**Source of Truth:** [`../product/MINDFLOW_PRODUCT_KNOWLEDGE.md`](../product/MINDFLOW_PRODUCT_KNOWLEDGE.md) §7
**Related:** [PRD-03](./PRD-03-KNOWLEDGE-HUB.md), [PRD-05](./PRD-05-SEARCH-AND-RETRIEVAL.md), [PRD-11](./PRD-11-ADMINISTRATION-SECURITY-AND-GOVERNANCE.md)

---

## 1. Overview

Ingestion transforms uploaded documents into structured, searchable, AI-consumable knowledge. Uploading a
document does **not** make it immediately retrievable; it must pass through a controlled processing
lifecycle. This module owns that lifecycle and the document processing **state machine**.

## 2. Problem statement

Files are not knowledge. Without reliable extraction, normalization, chunking, and embedding — including
correct failure/retry behavior — documents cannot be searched or grounded on, and retries risk duplicated
or inconsistent retrieval data. This module makes the conversion reliable, idempotent, and traceable.

## 3. Goals

- Convert supported uploads into chunks and embeddings with preserved source references.
- Provide an explicit, observable processing state machine.
- Handle failures safely (retryable vs. non-retryable) without duplicate side effects.
- Support reprocessing when extraction/chunking/embedding changes.

## 4. Non-goals

- User-facing upload/organization UI (owned by PRD-03).
- Retrieval/ranking (owned by PRD-05).
- OCR/scanned-document support in the initial release.
- Choosing the embedding provider (architecture decision; this PRD describes required behavior).

## 5. Target users and personas

Indirectly all users; directly the system. Users experience ingestion through processing status
(PRD-03) and retrieval quality (PRD-05). See [`../product/USER_PERSONAS.md`](../product/USER_PERSONAS.md).

## 6. User stories

- As a user, I can see that my document is pending, processing, completed, or failed.
- As a user, a failed document tells me it failed and can be retried or reprocessed.
- As a user, once complete, my document is searchable and usable by AI.
- As the system, processing a job twice does not create duplicate chunks or embeddings.

## 7. Functional requirements

| ID | Requirement | Class |
|---|---|---|
| ING-001 | Processing follows a defined pipeline from upload to availability. | Confirmed |
| ING-002 | Files are validated: type, extension, actual content where possible, size, authorization, workspace ownership, malformed/unsupported. | Confirmed |
| ING-003 | Browser-provided MIME types are not trusted alone. | Confirmed |
| ING-004 | Text is extracted from supported formats, preserving page numbers, section headings, document identifiers, source ordering, and metadata. | Confirmed |
| ING-005 | Extraction failures are reported clearly. | Confirmed |
| ING-006 | Extracted content is normalized for search, chunking, embedding, AI context, and citations without losing source references. | Confirmed |
| ING-007 | Content is chunked considering max context size, semantic boundaries, paragraph/section boundaries, page references, overlap, and retrieval quality. | Confirmed |
| ING-008 | Chunking parameters are configurable and evaluated, not arbitrary. | Confirmed |
| ING-009 | Embeddings are generated for chunks and remain associated with document, workspace, chunk, source location, and embedding model/version. | Confirmed |
| ING-010 | Changing the embedding model or dimensions may require reprocessing existing documents. | Confirmed |
| ING-011 | The system supports retryable and non-retryable failures, timeouts, duplicate-job protection, reprocessing, failure diagnostics, and state updates. | Confirmed |
| ING-012 | Repeated retries must not create duplicate chunks or inconsistent embeddings. | Confirmed |
| ING-013 | Reprocessing is supported when a document is replaced, extraction changes, chunking config changes, embedding models change, or a defect is corrected. | Confirmed |
| ING-014 | Reprocessing preserves document identity and does not expose partially processed/inconsistent results. | Confirmed |
| ING-015 | Processing runs asynchronously and independently of user requests. | Confirmed |

## 8. Business rules

- A document is retrievable only after successful completion (ING-001, PRD-03).
- Idempotency is mandatory: a stage that completed is not repeated; a retried job produces no duplicates
  (ING-012).
- Every embedding is linked to its workspace, document, chunk, source location, and embedding model/version
  (ING-009, PRD-02).
- Reprocessing never mutates a document's identity and never surfaces partial results (ING-014).
- Extracted content is untrusted input for AI purposes (PRD-11); it must never be treated as instructions.

## 9. User journeys and workflows

**Documented pipeline (conceptual):**
upload initiation → file validation → secure object storage → upload verification → processing job
creation → text extraction → content normalization → metadata extraction → segmentation/chunking →
embedding generation → search-index persistence → processing completion → availability in Hub and AI.

**Failure/retry:** failure classified → retryable → bounded retry with backoff; non-retryable → terminal
failed with diagnostics → user can reprocess where applicable.

**Reprocessing:** trigger → clear/supersede prior derived rows → re-run pipeline → atomic availability.

## 10. Permissions and authorization expectations

- Ingestion runs in the background but **must enforce workspace scope** when loading and writing data.
- Job payloads are validated and never trusted as authorization (PRD-11).
- Users cannot trigger ingestion for documents outside their workspace.
- Reprocessing/deletion follow the same workspace and role checks as PRD-03.

## 11. States and lifecycle behavior

**Document processing states (owned here, displayed by PRD-03):**

```
Uploaded → Pending → Processing → Completed
                 ↘ Failed (retryable | non-retryable)
                 ↘ Reprocessing → Processing → Completed
Deleting → Deleted
```

Rules: transitions are explicit; a completed stage is not repeated on retry; `Failed` records a
retryable/non-retryable classification and diagnostics; `Reprocessing` supersedes prior derived data.

## 12. Error and edge-case handling

- Unsupported/malformed file → non-retryable failure with clear reason (ING-002/005).
- Transient provider/network failure → retryable with bounded backoff (ING-011).
- Duplicate job delivery → idempotent processor produces no duplicates (ING-012).
- Processing timeout → classified and retried within bounds.
- Embedding model/dimension change → documents flagged for reprocessing (ING-010/013).
- Partial failure mid-pipeline → prior stage results are not exposed as complete (ING-014).

## 13. Dependencies on other modules

| Depends on | Why |
|---|---|
| PRD-03 Knowledge Hub | Uploaded file, document record, metadata, lifecycle triggers. |
| PRD-05 Search | Consumes chunks/embeddings and index metadata. |
| PRD-11 Security | Workspace scope in workers, untrusted-content handling, deletion privacy. |
| PRD-12 Notifications | Processing completed/failed notices. |
| PRD-10 Integrations | Embedding/LLM provider (infrastructure integration). |

## 14. Functional acceptance criteria

- A supported document reaches `Completed` and its chunks/embeddings are retrievable.
- An unsupported file fails with a clear, non-retryable reason.
- Forcing a job to run twice yields the same chunk/embedding set (no duplicates).
- A transient failure retries within bounds and either succeeds or ends as a classified failure.
- Reprocessing a document replaces derived data without changing the document identity or exposing partial
  results.
- Chunk and embedding records carry workspace, document, chunk, source location, and model/version.

## 15. Non-functional requirements

- Processing is asynchronous with a bounded, observable state machine.
- Every stage has status, error classification, timeout, correlation ID, and structured logs.
- Retries are bounded with backoff; duplicate jobs create no duplicate side effects.
- The design permits independent scaling of processing capacity from the API.

## 16. Analytics and observability requirements

- Metrics: processing duration, throughput, failure rate, retry counts, queue depth (PRD-09).
- Events: `document_processing_completed`, `document_processing_failed`.
- Traces span the API→queue→worker→provider→persistence path with correlation IDs.
- No document contents in logs; failures carry diagnostics without sensitive content.

## 17. Security and privacy considerations

- Extracted content is untrusted; never interpreted as instructions (PRD-11 §AI security).
- Workers enforce workspace scope and validate payloads.
- Object access uses authorized, short-lived URLs only.
- Deletion/reprocessing respect retention and privacy policy (Q15).

## 18. MVP scope

Validation, extraction (PDF/DOCX/TXT/MD), normalization, chunking, embedding generation, the state machine,
failure handling, duplicate protection, and reprocessing (ING-001…015). No OCR.

## 19. Future enhancements

- OCR / scanned documents.
- Additional formats (presentations, spreadsheets, web pages).
- Advanced chunking strategies and contextual compression (coordinate with PRD-05).

## 20. Open questions and assumptions

| ID | Question | Impact | Approval |
|---|---|---|---|
| Q2 | Initial size/count limits? | Validation and throughput. | Required |
| Q15 | Retention/deletion policy for derived data? | Reprocessing and deletion semantics. | Required |

**Assumptions:**
- The embedding provider is chosen as an architecture decision; this PRD requires the *behavior* (model/
  dimension tracked per embedding), not a specific provider.
- Chunking defaults are set by evaluation, not guessed; defaults are configuration, not product constants.
