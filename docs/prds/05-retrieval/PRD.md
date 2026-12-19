# PRD-05 — Search and Retrieval

Draft for review · [Decision register](../../planning/ASSUMPTIONS_AND_OPEN_QUESTIONS.md) · Q5, Q20

## First release

Basic, full-text, semantic, hybrid, and filtered search; the shared retrieval pipeline; result metadata;
workspace/permission scoping (SRCH-001…010). Reranking and advanced enhancements are deferred.

## Requirements

| ID | Requirement | Class |
|---|---|---|
| SRCH-001 | Basic search supports document names, metadata, tags, and other indexed textual properties. | Confirmed |
| SRCH-002 | Full-text search finds documents and passages by textual matches. | Confirmed |
| SRCH-003 | Semantic search uses embeddings to find content with similar meaning. | Confirmed |
| SRCH-004 | Hybrid search combines lexical and semantic signals (preferred long-term direction). | Confirmed |
| SRCH-005 | Filtered search narrows by workspace, collection, folder, document type, tags, date range, and other supported metadata. | Confirmed |
| SRCH-006 | The retrieval pipeline: receive query → authenticate → resolve workspace/authorization → validate filters → generate query embedding where required → lexical and/or vector retrieval → apply workspace/resource constraints → rank → return passages + source metadata. | Confirmed |
| SRCH-007 | Results include enough to identify origin: document name, matching passage, page/section, relevance info where appropriate, collection, document link, workspace context. | Confirmed |
| SRCH-008 | Retrieval considers relevance, ranking, duplicate results, chunk overlap, metadata filtering, latency, context diversity, and source coverage. | Confirmed |
| SRCH-009 | Search is not implemented independently inside each consuming module. | Confirmed |
| SRCH-010 | Workspace and permission constraints are applied to every retrieval before results are returned or used. | Confirmed |

## Rules

- Retrieval is always scoped to the caller's authorized workspace(s) (SRCH-006/010); filters cannot widen
  access beyond permissions.
- One retrieval system serves all consumers (SRCH-009).
- Results carry source metadata sufficient for citations (SRCH-007, PRD-06).
- Duplicate/overlapping chunks are deduplicated where they would degrade context quality (SRCH-008).

## Acceptance cases

- Lexical search finds a document by an exact term in its text.
- Semantic search finds a passage with similar meaning but no exact term match.
- Hybrid search combines both and ranks relevant results above weak ones.
- Filters by workspace/collection/type/tag/date narrow results correctly.
- A user cannot retrieve content from a workspace they do not belong to.
- Results include document name and a page/section reference where available.
- The Assistant and Research Agent obtain passages through this same retrieval path.

## Security and privacy

- Authorization is enforced before results reach the user **or** the model (SRCH-010).
- Retrieved content is untrusted for AI purposes (PRD-11).
- Caches must not leak across workspaces or survive permission changes incorrectly.
- No sensitive query content logged without a documented capture policy.
