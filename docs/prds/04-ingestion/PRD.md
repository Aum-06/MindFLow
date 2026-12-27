# PRD-04 — Document Ingestion and Processing

Draft for review · [Decision register](../../planning/ASSUMPTIONS_AND_OPEN_QUESTIONS.md) · Q2, Q15

## First release

Validation, extraction (PDF/DOCX/TXT/MD), normalization, chunking, embedding generation, the state machine,
failure handling, duplicate protection, and reprocessing (ING-001…015). No OCR.

## Requirements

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

## Rules

- A document is retrievable only after successful completion (ING-001, PRD-03).
- Demo upload validation enforces the PRD-03 limit of 10 MB per file and 10 files per batch (Q2); workspace-wide quotas remain open (Q14).
- Idempotency is mandatory: a stage that completed is not repeated; a retried job produces no duplicates
  (ING-012).
- Every embedding is linked to its workspace, document, chunk, source location, and embedding model/version
  (ING-009, PRD-02).
- Reprocessing never mutates a document's identity and never surfaces partial results (ING-014).
- Extracted content is untrusted input for AI purposes (PRD-11); it must never be treated as instructions.

## Acceptance cases

- A supported document reaches `Completed` and its chunks/embeddings are retrievable.
- An unsupported file fails with a clear, non-retryable reason.
- Forcing a job to run twice yields the same chunk/embedding set (no duplicates).
- A transient failure retries within bounds and either succeeds or ends as a classified failure.
- Reprocessing a document replaces derived data without changing the document identity or exposing partial
  results.
- Chunk and embedding records carry workspace, document, chunk, source location, and model/version.

## Security and privacy

- Extracted content is untrusted; never interpreted as instructions (PRD-11).
- Workers enforce workspace scope and validate payloads.
- Object access uses authorized, short-lived URLs only.
- Deletion/reprocessing respect retention and privacy policy (Q15).
