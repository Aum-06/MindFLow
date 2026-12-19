# PRD-05 — Search and Retrieval

**Document Type:** Product Requirements Document
**Module:** 5 — Search and Retrieval
**Prefix:** SRCH
**Status:** Draft for Review (condensed 2026-12-19)
**Source of Truth:** [../product/MINDFLOW_PRODUCT_KNOWLEDGE.md](../product/MINDFLOW_PRODUCT_KNOWLEDGE.md)
**Related:** [PRD-03](./PRD-03-KNOWLEDGE-HUB.md), [PRD-04](./PRD-04-DOCUMENT-INGESTION.md), [PRD-06](./PRD-06-AI-KNOWLEDGE-ASSISTANT.md), [PRD-07](./PRD-07-AI-RESEARCH-AGENT.md)
**Slices:** none yet — write just-in-time before building ([../../WORKFLOW.md](../../WORKFLOW.md) §5.3)

---

## Scope

A **shared** retrieval capability, implemented once and reused by the Knowledge Hub, Assistant, and Research
Agent. It finds relevant documents and passages, always within the caller's authorization boundary. It does
**not** own document storage (PRD-03), embedding generation (PRD-04), or answer generation (PRD-06).

## Functional requirements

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

## MVP boundary

Basic, full-text, semantic, hybrid, and filtered search; the shared retrieval pipeline; result metadata;
workspace/permission scoping (SRCH-001…010). Reranking and advanced enhancements deferred.

## Open questions

Q5 (first Assistant scopes) and Q20 (provider-unavailable behavior) — settle at slice time.

## Dependencies

Requires PRD-04 (chunks/embeddings), PRD-03 (metadata), PRD-02 (authorization). Consumed by PRD-06/07.

---

> **Condensed 2026-12-19.** Prior full text preserved at
> [../_archive/prds/PRD-05-SEARCH-AND-RETRIEVAL.md](../_archive/prds/PRD-05-SEARCH-AND-RETRIEVAL.md).

