# PRD-04 — Document Ingestion and Processing

**Document Type:** Product Requirements Document
**Module:** 4 — Document Ingestion and Processing
**Prefix:** ING
**Status:** Draft for Review (condensed 2026-12-19)
**Source of Truth:** [../product/MINDFLOW_PRODUCT_KNOWLEDGE.md](../product/MINDFLOW_PRODUCT_KNOWLEDGE.md)
**Related:** [PRD-03](./PRD-03-KNOWLEDGE-HUB.md), [PRD-05](./PRD-05-SEARCH-AND-RETRIEVAL.md)
**Slices:** none yet — write just-in-time before building ([../../WORKFLOW.md](../../WORKFLOW.md) §5.3)

---

## Scope

Ingestion converts uploaded files into structured, searchable, AI-consumable knowledge: validate, extract,
normalize, chunk, embed, index. It owns the document processing **state machine** and failure/retry behavior.
It does **not** own upload UI (PRD-03) or retrieval/ranking (PRD-05).

## Functional requirements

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

## MVP boundary

Validation, extraction, normalization, chunking, embeddings, explicit status machine, retryable vs
non-retryable failure handling, and idempotent reprocessing (ING-001…015). The embedding provider is an
architecture decision.

## Open questions

None blocking for the MVP slice; embedding model/dimensions chosen at slice time (ties to Q20).

## Dependencies

Requires PRD-03 (uploaded file/document record) and PRD-02 (workspace scope, re-checked in the worker).

---

> **Condensed 2026-12-19.** Prior full text preserved at
> [../_archive/prds/PRD-04-DOCUMENT-INGESTION.md](../_archive/prds/PRD-04-DOCUMENT-INGESTION.md).

