# MindFlow AI — Product Delivery Roadmap

**Document Type:** Planning
**Status:** Draft for Review
**Source of Truth:** [`../product/MINDFLOW_PRODUCT_KNOWLEDGE.md`](../product/MINDFLOW_PRODUCT_KNOWLEDGE.md) §20
**Companion:** [`../product/PRODUCT_ROADMAP.md`](../product/PRODUCT_ROADMAP.md)

Where the product roadmap states **intent and sequence**, this document states **delivery
considerations**: what must be true before each phase begins, what each phase depends on, and which open
decisions must be resolved first. It deliberately does **not** commit dates or effort estimates.

---

## 1. Delivery principles

- Satisfy dependencies before dependents (see [`PRODUCT_DEPENDENCIES.md`](./PRODUCT_DEPENDENCIES.md)).
- Resolve blocking open decisions before starting the phase they affect (see
  [`ASSUMPTIONS_AND_OPEN_QUESTIONS.md`](./ASSUMPTIONS_AND_OPEN_QUESTIONS.md)).
- Keep security and idempotency in the core, not bolted on.
- Prefer a thin, demoable vertical path over breadth when trade-offs arise.
- Every phase ends with verification (see [`../../WORKFLOW.md`](../../WORKFLOW.md) §7).

---

## 2. Phase readiness and gates

### Phase 1 — Product Foundation
**Prerequisites:** Repository + tooling bootstrap; auth provider selected (Q16).
**Resolve first:** Q1 (individual vs team) — determines whether invitations/roles are in scope.
**Exits when:** A user can authenticate, create/operate in a workspace, and isolation is enforced.

### Phase 2 — Knowledge Hub
**Prerequisites:** Phase 1 (workspace + authorization).
**Resolve first:** Q2 (limits), Q3 (folders/collections), Q4 (sharing model).
**Exits when:** Users can upload, organize, browse, preview, and delete documents.

### Phase 3 — Document Processing
**Prerequisites:** Phase 2 (uploaded documents); object storage; queue + worker.
**Resolve first:** Q2 (limits); embedding provider chosen (architecture decision).
**Exits when:** Documents are reliably converted to searchable chunks/embeddings with idempotent retries.

### Phase 4 — Search & Retrieval
**Prerequisites:** Phase 3 (chunks/embeddings); full-text + vector indexes.
**Resolve first:** none blocking (scope confirmed).
**Exits when:** Basic/full-text/semantic/hybrid/filtered search work, workspace-scoped.

### Phase 5 — AI Knowledge Assistant
**Prerequisites:** Phase 4 (retrieval); LLM provider; streaming.
**Resolve first:** Q5 (scopes), Q6 (general knowledge), Q7 (citations), Q8 (attachments).
**Exits when:** Grounded, cited, streamed answers over authorized knowledge.

### Phase 6 — AI Quality & Observability
**Prerequisites:** Phase 5 (assistant traffic to evaluate).
**Resolve first:** evaluation scope (defined with Q7).
**Exits when:** Retrieval/citation evaluation, traces, and token/cost tracking exist.

### Phase 7 — AI Research Agent
**Prerequisites:** Phase 4/5 (retrieval + grounding); external search provider (Q9); limits (Q14).
**Resolve first:** Q9 (external search), Q10 (plan approval), Q20 (provider unavailable).
**Exits when:** Bounded, source-preserving research produces structured reports.

### Phase 8 — Workflow Automation
**Prerequisites:** ING/RES events reliable; execution model; notifications.
**Resolve first:** Q11 (triggers), Q12 (templates), Q13 (steps).
**Exits when:** Reusable workflows run asynchronously with history and safe retries.

### Phase 9 — Production Readiness
**Prerequisites:** Phases 1–8 sufficiently complete.
**Resolve first:** Q14 (limits), Q15 (retention), Q17 (pricing), Q18 (admin analytics).
**Exits when:** Hardening, quotas, retention, audit, backup/recovery, and deploy/rollback are validated.

---

## 3. Decision → phase mapping (what blocks what)

| Phase | Blocking decisions |
|---|---|
| 1 | Q1, Q16 |
| 2 | Q2, Q3, Q4 |
| 3 | Q2 (+ architecture: embedding provider) |
| 4 | — |
| 5 | Q5, Q6, Q7, Q8 |
| 6 | — (evaluation scope) |
| 7 | Q9, Q10, Q20 |
| 8 | Q11, Q12, Q13 |
| 9 | Q14, Q15, Q17, Q18 |

---

## 4. Suggested milestone framing (no dates)

- **M1 — Foundation:** Authenticated user operating inside an isolated workspace.
- **M2 — Library:** Organized knowledge library with uploads, organization, preview, deletion.
- **M3 — Knowledge engine:** Documents processed into searchable, retrievable knowledge.
- **M4 — Search:** Users find relevant information reliably.
- **M5 — Assistant:** Grounded, cited Q&A. *(First full end-to-end demo: upload → ask → cited answer.)*
- **M6 — AI quality:** AI measurable and improvable.
- **M7 — Research:** Structured, source-supported reports.
- **M8 — Automation:** Reusable, observable workflows.
- **M9 — Production readiness:** Hardened, governable platform.

Milestones are gates, not estimates.

---

## 5. Sequencing guidance

- Build **WS isolation** and **ING idempotency** early — they are the highest-cost-to-retrofit items
  (see risks R-01, R-02).
- Implement **one retrieval path** and reuse it (SRCH-009) to avoid divergent search behavior.
- Introduce **AI evaluation with the Assistant** (Phase 5/6), not after — grounding is part of shipping it.
- Keep the **end-to-end slice** (upload → ask → cited answer) as the north-star demo; it crosses Phases
  2–5 and keeps the foundation honest.

---

## 6. What this roadmap does not do

- It does not assign dates, sprint counts, or effort estimates.
- It does not promote future capabilities into committed scope.
- It does not assume answers to any open question (see the decision register).
