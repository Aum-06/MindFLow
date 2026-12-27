# PRD-03 — Knowledge Hub

First-release scope approved 2026-12-27 · [Delivery plan](PLAN.md) · [Decision register](../../planning/ASSUMPTIONS_AND_OPEN_QUESTIONS.md) · Q2, Q3, Q4, Q5, Q15

## First release

Upload (single/multi, progress, retry), library (browse/search/filter/sort), metadata, collections,
tags, preview, rename and metadata updates, and deletion with derived-data cleanup (KH-001–012,
014, 016–019, 021). Folders are deferred (Q3); collection-scoped AI is delivered with PRD-06 (Q5).
Demo uploads are limited to 10 MB per file and 10 files per batch (Q2). Workspace-wide quotas (Q14)
remain open. Demo document deletion is permanent after confirmation; broader retention remains open (Q15).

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
| KH-013 | Users can create, rename, delete, and browse folders, and move documents between them. | Confirmed; deferred from first release (Q3) |
| KH-014 | Users can create, rename, and browse collections; add and remove documents. A document may belong to multiple collections; removal from one preserves the document and its other memberships. | Confirmed |
| KH-015 | Collections can be used as a scope for AI questions in the first Assistant release. | Confirmed (Q5); depends on PRD-05/06 |
| KH-016 | Users can create/assign multiple tags, filter by tags, and remove tags. | Confirmed |
| KH-017 | Users can preview supported documents (document info, extracted/rendered content, status, metadata, authorized download). | Confirmed |
| KH-018 | Users can rename, move, and update metadata of documents. | Confirmed |
| KH-019 | After confirmation, users can permanently delete documents in the demo, including source file and derived data such as extracted text, chunks, embeddings and cached results; deletion also considers dependent resources. | Confirmed; demo policy decided (Q15) |
| KH-020 | Restore is a future recycle-bin capability. | Future |
| KH-021 | Supported initial sources: PDF, DOCX, TXT, Markdown. | Confirmed |
| KH-022 | Folder hierarchy/behavior must be specified before implementation. | Open; deferred with folders |
| KH-023 | First release includes collections and tags; folders follow later. | Decided (Q3) |
| KH-024 | Demo uploads accept at most 10 MB per file and 10 files per batch; workspace-wide quotas remain open. | Partially decided (Q2; Q14 open) |

## Rules

- The Knowledge Hub distinguishes workspace, folder, collection, tag, and document — these are **not
  interchangeable** (source §6.4).
- Every document belongs to exactly one workspace (PRD-02 WS-016).
- Deletion must cascade to derived data (chunks, embeddings, cached results) so no orphaned retrieval
  content remains (KH-019).
- Document deletion in the demo requires user confirmation and permanent cleanup of the source and derived data (Q15); it has no restore flow.
- A document is not available for AI retrieval until processing completes (PRD-04).
- A collection is a logical grouping and can span the whole workspace; a folder is hierarchical.

## Acceptance cases

- A user can upload a PDF and see it appear with progress and a resulting status.
- A failed upload is visible and retryable where appropriate.
- A file over 10 MB or a batch over 10 files is rejected with a clear explanation; the server enforces both limits.
- A user can filter the library by type, tag, and collection and sort the results.
- A document can belong to multiple collections. Removing it from one leaves the document and its other memberships intact; folder moves are deferred.
- A document can be previewed and shows metadata and (when available) extracted content.
- After confirmation, deleting a document permanently removes its source and derived data; once retrieval exists, search no longer returns it. Canceling confirmation leaves it intact.

## Security and privacy

- File access is authorized and uses short-lived, narrowly scoped URLs (PRD-11).
- Buckets are private; object keys are server-generated.
- Document deletion follows the demo decision above; broader retention policy remains open (PRD-11, Q15).
- Upload validation never trusts browser-provided MIME alone (PRD-04).
- Documents are workspace-wide by default (Q4); authorization is enforced server-side. Collection membership does not grant access across workspaces.
