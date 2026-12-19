# MindFlow AI — Product Risks

**Document Type:** Planning / Risk Register
**Status:** Draft for Review
**Source of Truth:** [`../product/MINDFLOW_PRODUCT_KNOWLEDGE.md`](../product/MINDFLOW_PRODUCT_KNOWLEDGE.md)

Risks are classified by area and rated **Likelihood × Impact** (Low/Med/High). Each risk records a
mitigation and an early-warning signal. No numeric timelines or SLAs are invented.

---

## 1. Risk summary

| ID | Area | Risk | Likelihood | Impact | Severity |
|---|---|---|---|---|---|
| R-01 | Security | Tenant isolation gap leaks data across workspaces | Med | High | High |
| R-02 | Ingestion | Retries duplicate chunks/embeddings → inconsistent retrieval | High | High | High |
| R-03 | AI Quality | Fabricated or incorrect citations erode trust | Med | High | High |
| R-04 | AI Security | Prompt injection from documents/web pages | High | High | High |
| R-05 | Cost | Unbounded agent/research/workflow execution | Med | High | High |
| R-06 | Scope | Building the maximal option everywhere ("weeks" vs. reality) | High | Med | High |
| R-07 | Data | Deletion leaves orphaned derived data (chunks/embeddings) | Med | Med | Med |
| R-08 | Retrieval | Hybrid retrieval quality insufficient without reranking | Med | Med | Med |
| R-09 | Reliability | Provider outages break Assistant/Research | Med | Med | Med |
| R-10 | Product | Building invisible backend phases with no demo payoff | Med | Med | Med |
| R-11 | Complexity | Premature complexity (multi-agent, extra infra) | Med | Med | Med |
| R-12 | Decisions | Proceeding on unresolved open questions | High | Med | High |
| R-13 | Data Model | Embedding model/dimension change requires reprocessing | Med | Low | Low |
| R-14 | Governance | Unclear retention/deletion policy | Med | Med | Med |
| R-15 | Adversarial | Repeated mutation requests create duplicate effects | Low | Med | Low |

---

## 2. Risk detail

### R-01 — Tenant isolation gap
**Description:** A query, worker job, or retrieval path fails to scope by workspace, exposing one
workspace's data to another.
**Impact:** Severe trust and compliance failure.
**Mitigation:** Enforce workspace scope at the data layer; re-check in workers; never treat resource IDs as
authorization; test cross-workspace denial (SEC-001/002, WS-017).
**Early warning:** Any code path that loads a resource by ID before checking membership.

### R-02 — Ingestion idempotency failure
**Description:** A retried ingestion job creates duplicate chunks/embeddings, degrading retrieval and
inflating storage.
**Impact:** Inconsistent search/AI results; hard-to-untangle data.
**Mitigation:** Stable job IDs; unique constraints on `(document, version, chunkIndex)` and
`(chunkId, modelId)`; upsert instead of insert; explicit state machine; idempotency tests (ING-011/012).
**Early warning:** Any blind `create` in the ingestion path.

### R-03 — Citation fabrication
**Description:** The Assistant/Research cites a source that doesn't exist or doesn't support the claim.
**Impact:** Destroys the core trust differentiator.
**Mitigation:** Citations resolve to real chunks; validation step before returning; uncertainty when
evidence is insufficient; citation-correctness evaluation (ASSIST-006…008, RES-015).
**Early warning:** Any answer path that constructs citations without validating them.

### R-04 — Prompt injection
**Description:** Malicious content in a document or web page attempts to override instructions.
**Impact:** Unsafe behavior, data exposure, incorrect outputs.
**Mitigation:** Treat retrieved content as untrusted; never let it grant capabilities; validated,
least-privilege tools; bounded execution (ASSIST-014, RES-013, SEC-006).
**Early warning:** Prompts that interpolate retrieved text into instruction positions.

### R-05 — Unbounded execution / cost
**Description:** Research or workflows run away in iterations/time/cost.
**Impact:** Financial and reliability risk.
**Mitigation:** Iteration/time/cost limits; bounded loops; concurrency limits; usage records (RES-006/016,
WF-013, AN-004).
**Early warning:** Agent loops without an explicit cap.

### R-06 — Scope overreach
**Description:** Choosing the maximal option on every axis (full team model, folders + collections + tags,
provider abstraction) while targeting a fast build.
**Impact:** Slow progress; higher risk of foundational defects from rushing.
**Mitigation:** Resolve Q1/Q3 deliberately; sequence work; cut from the edges, not the security core.
**Early warning:** Trying to ship Phases 1–3 fully before any end-to-end demo.

### R-07 — Orphaned derived data on deletion
**Description:** Deleting a document leaves chunks/embeddings/caches behind.
**Impact:** Stale/leaked retrieval results; privacy risk.
**Mitigation:** Deletion cascades to derived data in one operation; verify search no longer returns it
(KH-019, SEC-005).
**Early warning:** Deletion implemented as "hide the row."

### R-08 — Retrieval quality ceiling
**Description:** Hybrid retrieval without reranking underperforms expectations.
**Impact:** Users/AI get weak context.
**Mitigation:** Evaluate retrieval; add reranking (a future enhancement) only if measured need exists
(SRCH-008; future list).
**Early warning:** Rising empty/low-relevance result rate.

### R-09 — Provider outage
**Description:** LLM, embedding, or web-search provider is unavailable.
**Impact:** Assistant/Research/ingestion degraded or blocked.
**Mitigation:** Degrade gracefully (lexical-only search, internal-only research); bounded retries; clear
status (Q20).
**Early warning:** Elevated provider error/latency metrics (AN-003).

### R-10 — Invisible phases
**Description:** Phases 1–3 produce little user-visible value for a portfolio/learning context.
**Impact:** Motivation and demonstration risk.
**Mitigation:** Track an end-to-end slice (upload → ask → cited answer) as a north-star; or explicitly
treat the foundation as the deliverable.
**Early warning:** Long stretches without a demoable path.

### R-11 — Premature complexity
**Description:** Introducing multi-agent orchestration, extra databases, or frameworks before validated.
**Impact:** Maintenance burden; slower delivery.
**Mitigation:** Source §21 and tech doc §29 restrict initial scope; require a documented proposal for new
major technology.
**Early warning:** New infrastructure without a measured requirement.

### R-12 — Proceeding on unresolved decisions
**Description:** Building against Q1–Q20 answers that were never confirmed.
**Impact:** Rework; incorrect scope.
**Mitigation:** Check the decision register and resolve blocking product questions before implementation.
**Early warning:** A PRD/requirement that assumes an answer to an open question.

### R-13 — Embedding model change
**Description:** Switching embedding model/dimensions invalidates existing vectors.
**Impact:** Full reprocessing required.
**Mitigation:** Store model/dimensions per embedding; treat a change as a controlled reprocess (ING-010/013).
**Early warning:** A hardcoded dimension in the schema with no model tracking.

### R-14 — Unclear retention/deletion policy
**Description:** No agreed retention policy across data classes.
**Impact:** Inconsistent deletion; privacy/compliance ambiguity.
**Mitigation:** Decide Q15; apply one documented policy uniformly (SEC-005).
**Early warning:** Different modules deleting data differently.

### R-15 — Repeated mutation abuse
**Description:** Rapid repeated mutation requests create duplicate effects.
**Impact:** Data inconsistency.
**Mitigation:** Idempotent operations; stable identifiers; rate limits on sensitive endpoints (SEC-007).
**Early warning:** Mutations without idempotency or limits.

---

## 3. Top risks to resolve first

1. **R-12 / R-06** — settle Q1 and Q3 before committing Phase 1–2 scope.
2. **R-01** — establish workspace isolation before any resource module.
3. **R-02** — establish ingestion idempotency before building search.
4. **R-03 / R-04** — decide citation format (Q7) and bake in untrusted-content handling before Assistant.
5. **R-05** — enforce execution limits before Research/Workflows ship.

*(Ratings are qualitative judgments to guide sequencing, not measured probabilities. They should be
revised as the product and workload become concrete.)*
