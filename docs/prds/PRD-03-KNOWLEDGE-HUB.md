# PRD-03 — Knowledge Hub

**Document Type:** Product Requirements Document
**Module:** 3 — Knowledge Hub
**Prefix:** `KH`
**Status:** Draft for Review
**Source of Truth:** [`../product/MINDFLOW_PRODUCT_KNOWLEDGE.md`](../product/MINDFLOW_PRODUCT_KNOWLEDGE.md) §6
**Related:** [PRD-04](./PRD-04-DOCUMENT-INGESTION.md), [PRD-05](./PRD-05-SEARCH-AND-RETRIEVAL.md), [PRD-02](./PRD-02-WORKSPACES-AND-COLLABORATION.md)

---

## 1. Overview

The Knowledge Hub is the central information management area of MindFlow AI: a unified place to upload,
organize, browse, preview, and manage knowledge resources. It is not merely a file-upload interface — it is
the foundation on which search, AI assistance, research, and automation depend.

## 2. Problem statement

Users need to bring documents into one place and impose meaningful organization (folders, collections,
tags) so their knowledge can be reliably searched, previewed, and used by AI features — without the library
degrading into an unstructured pile of files.

## 3. Goals

- Let users upload documents (single and multiple) and see progress/status.
- Provide a searchable, filterable, sortable document library with metadata.
- Provide organization via folders, collections, and tags.
- Provide document preview without a forced download.
- Provide lifecycle operations (rename, move, update metadata, delete) that respect derived data.

## 4. Non-goals

- Processing documents into chunks/embeddings (owned by PRD-04).
- Search ranking/retrieval internals (owned by PRD-05).
- Real-time collaborative editing.
- Scanned-document/OCR support in the initial release.

## 5. Target users and personas

Individual Knowledge Worker, Researcher/Analyst, Team Member. See
[`../product/USER_PERSONAS.md`](../product/USER_PERSONAS.md).

## 6. User stories

- As a user, I can upload one or many documents and watch progress.
- As a user, I can see files fail and retry where appropriate.
- As a user, I can browse, search by name, filter, and sort my documents.
- As a user, I can organize documents into folders and collections and tag them.
- As a user, I can preview a document and read its extracted content and metadata.
- As a user, I can rename, move, and delete documents.

## 7. Functional requirements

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

## 8. Business rules

- The Knowledge Hub distinguishes workspace, folder, collection, tag, and document — these are **not
  interchangeable** (source §6.4).
- Every document belongs to exactly one workspace (PRD-02 WS-016).
- Deletion must cascade to derived data (chunks, embeddings, cached results) so no orphaned retrieval
  content remains (KH-019).
- A document is not available for AI retrieval until processing completes (PRD-04).
- A collection is a logical grouping and can span the whole workspace; a folder is hierarchical.

## 9. User journeys and workflows

**Upload:** select file(s) → upload with progress → upload verified → processing status shown → document
appears in library.
**Organize:** create folder/collection → move or add documents → assign tags → browse/filter.
**Preview:** open document → view metadata, extracted content, status → download if authorized.
**Delete:** request delete → cascade to derived data → document removed.

## 10. Permissions and authorization expectations

- All operations are workspace-scoped and role-aware (PRD-02): Members create/manage permitted resources;
  Viewers read only.
- A document/folder/collection from another workspace is never accessible, even by ID (WS-017).
- Download/preview requires authorization; presigned access is issued only after authorization (PRD-11).
- Visibility default (workspace-wide vs. restricted) is open (Q4).

## 11. States and lifecycle behavior

Document processing states are owned by PRD-04 and surfaced here: `Uploaded → Pending → Processing →
Completed → Failed → Reprocessing → Deleting → Deleted`. This PRD displays but does not own the state machine.

Folder/collection/tag lifecycle: created → renamed → (documents added/removed) → deleted subject to rules.

## 12. Error and edge-case handling

- Unsupported file type → rejected with a clear message (validation detail in PRD-04).
- Upload interrupted → visible failure; retry where appropriate (KH-005).
- Deleting a folder containing documents → policy-defined (block, reparent, or cascade) — to be specified
  with KH-022.
- Duplicate file names → allowed with distinct identities; disambiguation in UI.
- A document still processing → preview shows status rather than empty content.

## 13. Dependencies on other modules

| Depends on | Why |
|---|---|
| PRD-02 Workspaces | Ownership, roles, isolation. |
| PRD-04 Ingestion | Converts uploads into searchable knowledge; owns the status machine. |
| PRD-05 Search | Name/metadata/tag search and filtering reuse shared retrieval. |
| PRD-11 Security | Authorization, secure file access, deletion/privacy. |
| PRD-12 Notifications | Processing completed/failed notices. |

## 14. Functional acceptance criteria

- A user can upload a PDF and see it appear with progress and a resulting status.
- A failed upload is visible and retryable where appropriate.
- A user can filter the library by type, tag, and collection and sort the results.
- A document can be moved between folders and added/removed from a collection.
- A document can be previewed and shows metadata and (when available) extracted content.
- Deleting a document removes its derived chunks/embeddings (verified by search no longer returning it).

## 15. Non-functional requirements

- Upload handles large files via direct/streamed transfer with progress (mechanics in architecture docs).
- Library listing is paginated and responsive under large document counts.
- Preview degrades gracefully for formats without rich rendering.
- All lists have loading, empty, and error states; keyboard-navigable.

## 16. Analytics and observability requirements

- Product events: `document_uploaded`, `document_upload_failed`, `document_deleted`, `collection_created`,
  `folder_created`, `tag_assigned`.
- Counts for uploads/processed/storage feed PRD-09.
- No document contents in analytics or logs.

## 17. Security and privacy considerations

- File access is authorized and uses short-lived, narrowly scoped URLs (PRD-11).
- Buckets are private; object keys are server-generated.
- Deletion honors retention/deletion policy (PRD-11, Q15).
- Upload validation never trusts browser-provided MIME alone (PRD-04).

## 18. MVP scope

Upload (single/multi, progress, retry), library (browse/search/filter/sort), metadata, folders,
collections, tags, preview, rename/move/delete with derived-data cleanup (KH-001…019, 021). Pending Q2/Q3
decisions may trim folder/collection scope.

## 19. Future enhancements

- Recycle bin / restore (KH-020).
- Web pages, images, scanned documents, presentations, spreadsheets, manual notes.
- Rich collection-based scoping and knowledge recommendations.

## 20. Open questions and assumptions

| ID | Question | Impact | Approval |
|---|---|---|---|
| Q2 | Initial document size and file-count limits? | Upload/ingestion/storage constraints. | Required |
| Q3 | Folders **and** collections both in the first release? | Organization UI and data model scope. | Required |
| Q4 | Default sharing model? | Permissions/default visibility. | Required |

**Assumption:** Extracted text is stored separately from the original file so preview can work without
download (mechanics in architecture docs).
