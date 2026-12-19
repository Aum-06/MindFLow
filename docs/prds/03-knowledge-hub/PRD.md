# PRD-03 — Knowledge Hub

Draft for review · [Decision register](../../planning/ASSUMPTIONS_AND_OPEN_QUESTIONS.md) · Q2, Q3, Q4

## First release

Upload (single/multi, progress, retry), library (browse/search/filter/sort), metadata, folders,
collections, tags, preview, rename/move/delete with derived-data cleanup (KH-001…019, 021). Pending Q2/Q3
decisions may trim folder/collection scope.

## Requirements

| ID | Requirement | Class |
|---|---|---|
| KH-001 | Users can upload a single document. | Confirmed |
| KH-002 | Users can upload multiple documents. | Confirmed |
| KH-003 | Users can see upload progress. | Confirmed |
| KH-004 | Users can see upload failures. | Confirmed |
| KH-005 | Users can retry failed uploads where appropriate. | Confirmed |
| KH-006 | Users can view a document's processing status. | Confirmed |
| KH-007 | Users can browse a centralized document listing. | Confirmed |
| KH-008 | Users can search documents by name. | Confirmed |
| KH-009 | Users can filter documents. | Confirmed |
| KH-010 | Users can sort documents. | Confirmed |
| KH-011 | Users can open document details and view metadata. | Confirmed |
| KH-012 | Document metadata includes name, type, size, upload date, uploader, workspace, collection, tags, status, last modified. | Confirmed |
| KH-013 | Users can create, rename, delete, and browse folders, and move documents between them. | Confirmed |
| KH-014 | Users can create, rename, and browse collections; add and remove documents. | Confirmed |
| KH-015 | Collections can be used as a scope for AI questions. | Confirmed |
| KH-016 | Users can create/assign multiple tags, filter by tags, and remove tags. | Confirmed |
| KH-017 | Users can preview supported documents (document info, extracted/rendered content, status, metadata, authorized download). | Confirmed |
| KH-018 | Users can rename, move, and update metadata of documents. | Confirmed |
| KH-019 | Users can delete documents; deletion considers source file, extracted text, chunks, embeddings, cached results, and dependent resources. | Confirmed |
| KH-020 | Restore is a future recycle-bin capability. | Future |
| KH-021 | Supported initial sources: PDF, DOCX, TXT, Markdown. | Confirmed |
| KH-022 | Folder hierarchy/behavior must be specified before implementation. | Open |
| KH-023 | Whether folders and collections are both required in the first release is open. | Open (Q3) |
| KH-024 | Initial document size and file-count limits are open. | Open (Q2) |

## Rules

- The Knowledge Hub distinguishes workspace, folder, collection, tag, and document — these are **not
  interchangeable** (source §6.4).
- Every document belongs to exactly one workspace (PRD-02 WS-016).
- Deletion must cascade to derived data (chunks, embeddings, cached results) so no orphaned retrieval
  content remains (KH-019).
- A document is not available for AI retrieval until processing completes (PRD-04).
- A collection is a logical grouping and can span the whole workspace; a folder is hierarchical.

## Acceptance cases

- A user can upload a PDF and see it appear with progress and a resulting status.
- A failed upload is visible and retryable where appropriate.
- A user can filter the library by type, tag, and collection and sort the results.
- A document can be moved between folders and added/removed from a collection.
- A document can be previewed and shows metadata and (when available) extracted content.
- Deleting a document removes its derived chunks/embeddings (verified by search no longer returning it).

## Security and privacy

- File access is authorized and uses short-lived, narrowly scoped URLs (PRD-11).
- Buckets are private; object keys are server-generated.
- Deletion honors retention/deletion policy (PRD-11, Q15).
- Upload validation never trusts browser-provided MIME alone (PRD-04).
