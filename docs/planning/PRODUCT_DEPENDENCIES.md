# MindFlow AI — Product Dependencies

**Document Type:** Planning
**Status:** Draft for Review
**Source of Truth:** [`../product/MINDFLOW_PRODUCT_KNOWLEDGE.md`](../product/MINDFLOW_PRODUCT_KNOWLEDGE.md)

Describes how modules depend on one another and the order in which capabilities can realistically be built.
Phase sequencing lives in [the product knowledge](../product/MINDFLOW_PRODUCT_KNOWLEDGE.md) §20.

---

## 1. The critical path

```
AUTH (identity)
   └─► WS (workspace + authorization context)  ← security boundary for everything
          └─► KH (documents, folders, collections, tags)
                 └─► ING (extract → normalize → chunk → embed → index)
                        └─► SRCH (shared, workspace-scoped retrieval)
                               └─► ASSIST (grounded, cited answers)
                                     └─► RES (plan → search → evaluate → synthesize → report)
                                           └─► WF (orchestrate reusable operations)

SEC enforces cross-cutting security/governance at every layer.
NOTIF, AN, INT attach laterally as events/measurement/sources become available.
```

If any earlier link is weak (especially **WS isolation** and **ING idempotency**), later links inherit
defects that are expensive to fix.

---

## 2. Module dependency matrix

Rows depend on columns.

| Depends on → | AUTH | WS | KH | ING | SRCH | ASSIST | RES | WF | AN | INT | SEC | NOTIF |
|---|---|---|---|---|---|---|---|---|---|---|---|---|
| AUTH | — | ○ | | | | | | | | ● | ● | ● |
| WS | ● | — | | | | | | | | | ● | ● |
| KH | ● | ● | — | ● | ● | | | | | | ● | ● |
| ING | | ● | ● | — | ● | | | | | ● | ● | ● |
| SRCH | | ● | ● | ● | — | | | | | | ● | |
| ASSIST | | ● | ● | ● | ● | — | | | ● | | ● | |
| RES | | ● | ● | ● | ● | ● | — | | ● | ● | ● | ● |
| WF | | ● | ● | ● | ● | ● | ● | — | ● | ● | ● | ● |
| AN | ● | ● | ● | ● | ● | ● | ● | ● | — | ● | ● | ○ |
| INT | | ● | ● | ● | | | | | ● | — | ● | ● |
| SEC | ● | ● | ● | ● | ● | ● | ● | ● | ● | ● | — | ● |
| NOTIF | | ● | | ● | | | ● | ● | ● | ● | ● | — |

● depends on  ○ indirect/soft  (blank = no direct dependency)

---

## 3. Hard vs. soft dependencies

**Hard (cannot ship consumer without provider):**

- SRCH requires ING (embeddings/chunks) and KH (metadata) and WS (authorization).
- ASSIST requires SRCH and WS; only `Completed` documents (ING) are retrievable.
- RES requires SRCH (internal) and INT (external web search provider).
- WF requires the step capabilities it orchestrates (KH/ING/SRCH/ASSIST/RES).
- Every module requires WS for authorization and SEC for enforcement.

**Soft (can be added later without blocking):**

- AN attaches to events from all modules; early phases can ship with minimal analytics.
- NOTIF attaches to events; the product works without it, but UX suffers.
- INT (user-facing) is optional early; infrastructure INT is required early (AI, storage, auth, email).

---

## 4. Capability-level dependencies worth calling out

| Capability | Depends on | Note |
|---|---|---|
| Document retrieval | ING completion state (`Completed`) | Never retrieve partially processed docs. |
| Citations | ING source metadata (page/section) | Citations need preserved source references. |
| Hybrid search | pgvector embeddings + full-text index | Both must exist and stay consistent. |
| Reprocessing | Embedding model/dimension tracking | A model change is a reprocess, not a rewrite. |
| Research report | SRCH + external provider + bounded loop | Cost/limits required before shipping. |
| Workflow event triggers | Events from ING/RES | Event plumbing precedes event triggers. |
| Usage limits | Durable usage records | Enforced by owning module, reported by AN. |
| Audit logs | Consistent event emission | Requires cross-module event discipline. |

---

## 5. Implementation ordering implications

1. **WS isolation before any resource module** — building KH/ING before isolation is a security debt that
   is costly to retrofit.
2. **ING idempotency before SRCH** — retrieval quality depends on consistent chunks/embeddings.
3. **One SRCH implementation** — Assistant and Research must not fork retrieval; fork only for measured
   reasons.
4. **SEC enforcement in workers from day one** — background jobs must re-check workspace scope.
5. **AI quality (AN/evals) alongside ASSIST, not after** — measuring grounding is part of shipping it.

---

## 6. External/infrastructure dependencies

| Dependency | Needed by | Phase |
|---|---|---|
| PostgreSQL + pgvector | All persistence + retrieval | 1 |
| Authentication provider | AUTH | 1 |
| Queue + Redis | ING, RES, WF, NOTIF | 3 |
| Object storage | KH/ING | 2–3 |
| Embedding provider | ING, SRCH | 3–4 |
| LLM provider | ASSIST, RES, WF | 5 |
| Web search provider | RES | 7 |
| Email provider | NOTIF | 1 (invitations) |
| AI observability | ASSIST, RES | 5–6 |

---

## 7. Open decisions affecting dependencies

- Q1 (individual vs team) changes whether WS invitation/role complexity is on the Phase 1 critical path.
- Q3 (folders + collections) changes KH's schema and SRCH filter surface.
- Q16 (initial integrations) determines when external search (RES) and any content integrations ship.
- Q11/Q13 (workflow triggers/steps) determine which event and capability dependencies WF incurs.
