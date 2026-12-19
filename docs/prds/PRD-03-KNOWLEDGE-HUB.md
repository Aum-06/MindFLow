# PRD-03 — Knowledge Hub

**Document Type:** Product Requirements Document
**Module:** 3 — Knowledge Hub
**Prefix:** KH
**Status:** Draft for Review (condensed 2026-12-19)
**Source of Truth:** [../product/MINDFLOW_PRODUCT_KNOWLEDGE.md](../product/MINDFLOW_PRODUCT_KNOWLEDGE.md)
**Related:** [PRD-02](./PRD-02-WORKSPACES-AND-COLLABORATION.md), [PRD-04](./PRD-04-DOCUMENT-INGESTION.md), [PRD-05](./PRD-05-SEARCH-AND-RETRIEVAL.md)
**Slices:** none yet — write just-in-time before building ([../../WORKFLOW.md](../../WORKFLOW.md) §5.3)

---

## Scope

The Knowledge Hub is the user-facing home for knowledge resources: upload, organize, browse, preview, and
manage documents. It does **not** process files into chunks/embeddings (PRD-04) or implement ranking (PRD-05).

## Functional requirements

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

## MVP boundary

Upload (single/multi, progress, retry), library (browse/search/filter/sort), metadata, folders, collections,
tags, preview, rename/move/delete with derived-data cleanup (KH-001…019, 021). Folder/collection scope may
be trimmed by Q2/Q3.

## Open questions

Q2 (size/count limits), Q3 (folders vs collections), KH-022 (folder semantics) — settle at slice time.

## Dependencies

Requires PRD-02 (isolation/roles), PRD-04 (processing), PRD-05 (name/metadata search).

---

> **Condensed 2026-12-19.** Prior full text preserved at
> [../_archive/prds/PRD-03-KNOWLEDGE-HUB.md](../_archive/prds/PRD-03-KNOWLEDGE-HUB.md).

