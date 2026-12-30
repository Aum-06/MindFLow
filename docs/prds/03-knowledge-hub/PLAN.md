# Knowledge Hub delivery plan

Planned against the first-release scope approved 2026-12-27 · [Requirements](PRD.md) · [Decision register](../../planning/ASSUMPTIONS_AND_OPEN_QUESTIONS.md) · [Architecture](../../architecture/OVERVIEW.md)

The proposed order is S01 → S02 → combined S03/S05 and S04; the latter slices can be sequenced around their cross-module prerequisites. Each slice requires its own scope review before implementation. IDs share the KH prefix. Q2 sets demo upload limits; Q15 sets permanent demo document deletion while broader retention remains open. Q5 includes collection scope in the first Assistant release. Dependencies are prerequisites, not approval. Review UI before implementing UI slices.

| Slice | Outcome | IDs | Needs | State | PR / evidence |
| --- | --- | --- | --- | --- | --- |
| [S01](slices/S01-document-foundation.md) | Establish workspace-scoped document records and private source access foundations, with authorization and an honest empty library. | 007, 011–012 foundations, 017 access foundation, 021 foundation | Merged PRD-01/02 foundations; storage design and development resources | Merged | [PR #39](https://github.com/Aum-06/MindFLow/pull/39) · [Verification evidence](slices/S01-document-foundation.md#implementation-evidence-and-remaining-work) |
| [S02](slices/S02-document-upload.md) | Upload supported documents individually and in batches; show progress, failure and appropriate retry in the library. | 001–005, 007, 012 partial, 021 partial, 024 | S01 merged, upload validation boundary and UI approved | Merged | [PR #40](https://github.com/Aum-06/MindFLow/pull/40) · [Verification evidence](slices/S02-document-upload.md) |
| [S03](slices/S03-document-organization-and-deletion.md) (includes S05) | Find and organize documents, update their details, and confirm deletion with recoverable cleanup. | 008–012, 014, 016, 018 partial, 019 partial | S02 merged; PRD-04/05 cleanup contracts when their data exists | In review | Owner approved scope and [sidebar UI](slices/S03-organization-prototype.html); stale-worker fencing deferred |
| S04 | Display document details, authorized preview and actual processing status as ingestion provides them. | 006, 011–012, 017, 021 partial | S02; PRD-04 processing and extraction; reviewed UI | Planned; cross-module dependency | — |
| S05 | Folded into S03; deletion remains part of the combined slice. | 019 | See S03 | Folded into S03 | [Combined brief](slices/S03-document-organization-and-deletion.md) |

For the combined slice, Owners, Admins and Members can organize and delete documents, with Viewers limited to browsing. The owner accepted the existing 60-second signed-link window for links issued before deletion starts. The combined brief records the access and cleanup behavior.

## Slice acceptance and shared foundations

| Slice | Independent evidence |
| --- | --- |
| S01 | An authorized owner sees only the active workspace's library; using controlled fixtures where upload is not yet available, another user cannot access a document or source by guessing identifiers. Empty and failed library loads are distinguishable. |
| S02 | Single and multiple supported files show progress and eventual result; invalid files fail clearly, and appropriate retries do not create duplicate effects. Limits are enforced server-side and cross-workspace upload is denied. Upload completion is not represented as processing completion. |
| S03 | Name search, type, tag and collection filters, and sorting return the expected workspace documents. Create and rename collections, add one document to multiple collections, then remove it from one without removing the document or its other memberships. Assign and remove multiple tags; another workspace cannot inspect or change them. |
| S04 | Details show available metadata and real status. Authorized preview shows supported available content; unavailable extraction and failed processing are presented honestly. Unauthorized preview and download are denied. |
| S05 | Canceling confirmation preserves the document. Confirming deletion permanently removes the source and each existing derived representation; failed cleanup is visible or recoverable and repeated work has no duplicate effects. Retrieval cannot return deleted content once PRD-05 exists. |

## Dependencies and ownership

- PRD-01 supplies identity and PRD-02 supplies workspace membership and authorization. PRD-03 must enforce access to its own resources; Q4 makes documents workspace-wide by default.
- PRD-04 owns validation, extraction and idempotent asynchronous processing; S02 needs its validation contract and S04 its actual status and content. PRD-05 owns shared authorized retrieval, including collection filtering. PRD-06 owns Assistant scope selection (Q5). PRD-11 owns broader retention and governance policy; security enforcement is required in each slice.
- The module-level KH/ING/SRCH dependency matrix describes capability relationships, not a requirement to finish each entire module first. Sequence document foundations → upload and ingestion contracts → processing → retrieval integration. No slice graph cycle is intended; integration and full source support remain partial until the dependent capabilities exist.
- ADR-004 accepts private source storage and signed GET access for S01. Upload, queue delivery and deletion designs remain undecided. Architect review compared API-mediated versus direct signed upload, durable cleanup versus synchronous cleanup, and a status contract versus an immediate ingestion integration. Select alternatives during slice planning and agree whether a new ADR is required. ADR-001 remains proposed; ADR-002/003 accepted.

## Deferred and partial coverage

- KH-013 and KH-022 folder management and hierarchy are deferred under Q3; KH-018 folder moves follow them. KH-020 restore remains future scope.
- KH-015 collection-scoped AI depends on PRD-05 collection filtering and PRD-06 scope selection. KH-019 cleanup covers derived resources as their owning modules introduce them. KH-021 is fully supported only when ingestion, storage, retrieval and lifecycle are all delivered.
- S04 preview behavior needs definition during S04 planning. Broader platform retention and workspace-wide quotas remain unsettled.
- Render's upstream upload ingress bounds are deferred for solo developer use and testing at the user's request. The resource-exhaustion risk and revisit criteria are recorded in [S02](slices/S02-document-upload.md#deferred-ingress-decision).

## Next step

Prepare implementation of the approved combined S03/S05 against `main`. Refine deletion recovery and verify provider behavior during delivery. Revisit the deferred ingress bounds before expanding use.
