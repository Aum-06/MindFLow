# MindFlow AI — Requirements Traceability

**Document Type:** Planning / Traceability
**Status:** Draft for Review
**Source of Truth:** [`../product/MINDFLOW_PRODUCT_KNOWLEDGE.md`](../product/MINDFLOW_PRODUCT_KNOWLEDGE.md)

Traces the chain: **Product capability → PRD requirement → Acceptance criterion → Implementation issue → Test.**

The "Implementation issue" and "Test" columns are intentionally **TBD** — no implementation exists yet and
their exact references are established when work begins. This preserves traceability without inventing
artifacts.

---

## 1. Requirement ID ranges (as authored)

| Prefix | Module | PRD | IDs used |
|---|---|---|---|
| AUTH | Auth & User Management | [PRD-01](../prds/PRD-01-AUTH-AND-USER-MANAGEMENT.md) | AUTH-001…027 |
| WS | Workspaces & Collaboration | [PRD-02](../prds/PRD-02-WORKSPACES-AND-COLLABORATION.md) | WS-001…024 |
| KH | Knowledge Hub | [PRD-03](../prds/PRD-03-KNOWLEDGE-HUB.md) | KH-001…024 |
| ING | Document Ingestion | [PRD-04](../prds/PRD-04-DOCUMENT-INGESTION.md) | ING-001…015 |
| SRCH | Search & Retrieval | [PRD-05](../prds/PRD-05-SEARCH-AND-RETRIEVAL.md) | SRCH-001…010 |
| ASSIST | AI Knowledge Assistant | [PRD-06](../prds/PRD-06-AI-KNOWLEDGE-ASSISTANT.md) | ASSIST-001…019 |
| RES | AI Research Agent | [PRD-07](../prds/PRD-07-AI-RESEARCH-AGENT.md) | RES-001…019 |
| WF | Workflow Automation | [PRD-08](../prds/PRD-08-WORKFLOW-AUTOMATION.md) | WF-001…021 |
| AN | Analytics & Usage | [PRD-09](../prds/PRD-09-ANALYTICS-AND-USAGE.md) | AN-001…010 |
| INT | Integrations | [PRD-10](../prds/PRD-10-INTEGRATIONS.md) | INT-001…008 |
| SEC | Security & Governance | [PRD-11](../prds/PRD-11-ADMINISTRATION-SECURITY-AND-GOVERNANCE.md) | SEC-001…011 |
| NOTIF | Notifications & Activity | [PRD-12](../prds/PRD-12-NOTIFICATIONS-AND-ACTIVITY.md) | NOTIF-001…006 |

---

## 2. Capability → requirement → acceptance → issue → test

### Module 1 — Authentication (`AUTH`)

| Capability | Requirement IDs | Acceptance criterion (§14) | Issue | Test |
|---|---|---|---|---|
| Registration & identity | AUTH-001…004, 016, 017 | New user registers and reaches workspace selection | TBD | TBD |
| Login/session/logout | AUTH-005…007, 022 | Expired session forces re-auth without data leak; reused refresh credential revokes the family | TBD | TBD |
| Email verification | AUTH-003, 025 | With the gate on, unverified login is rejected with a resend option; with it off, registration is immediately usable | TBD | TBD |
| Password reset & change | AUTH-021, 027 | Reset link works; after reset all prior sessions are invalid | TBD | TBD |
| Consumer sign-in | AUTH-023, 024 | Google/GitHub sign-in works; linking occurs only for a verified existing account | TBD | TBD |
| Profile & settings | AUTH-008…010, 012 | Display name/password change persist; email change deferred | TBD | TBD |
| Account lifecycle | AUTH-013, 014, 026 | Deletion preserves shared workspace data; Suspended blocks sign-in | TBD | TBD |
| Onboarding | AUTH-015 | Guided flow reachable and resumable (auth-side handoff) | TBD | TBD |
| Identity↔authorization separation | AUTH-018, 019, 020 | Non-member cannot reach workspace resource; auth is application-owned | TBD | TBD |

### Module 2 — Workspaces (`WS`)

| Capability | Requirement IDs | Acceptance criterion | Issue | Test |
|---|---|---|---|---|
| Creation/ownership/switching | WS-001…005, 015 | Creator is owner; switching changes context | TBD | TBD |
| Invitations/membership | WS-007…009, 018 | Invite→accept→access; removal revokes access | TBD | TBD |
| Roles (RBAC) | WS-010…014 | Role-appropriate access enforced | TBD | TBD |
| Isolation | WS-016, 017 | Cross-workspace ID access denied | TBD | TBD |
| Safeguards | WS-019 | Last owner cannot be removed without transfer | TBD | TBD |

### Module 3 — Knowledge Hub (`KH`)

| Capability | Requirement IDs | Acceptance criterion | Issue | Test |
|---|---|---|---|---|
| Upload | KH-001…006 | Upload shows progress and resulting status | TBD | TBD |
| Library | KH-007…012 | Filter/sort/library with metadata | TBD | TBD |
| Folders/collections/tags | KH-013…016 | Organize, move, add/remove, tag | TBD | TBD |
| Preview | KH-017 | Preview shows metadata/content | TBD | TBD |
| Lifecycle/delete | KH-018, 019 | Delete removes derived data | TBD | TBD |
| Sources | KH-021 | PDF/DOCX/TXT/MD supported | TBD | TBD |

### Module 4 — Ingestion (`ING`)

| Capability | Requirement IDs | Acceptance criterion | Issue | Test |
|---|---|---|---|---|
| Validation | ING-002, 003 | Unsupported file fails clearly | TBD | TBD |
| Extraction/normalization | ING-004…006 | Text + source refs preserved | TBD | TBD |
| Chunking/embedding | ING-007…010 | Chunks/embeddings linked to source | TBD | TBD |
| Failure/idempotency | ING-011, 012 | Duplicate run → no duplicate chunks | TBD | TBD |
| Reprocessing | ING-013, 014 | Identity preserved; no partial exposure | TBD | TBD |
| Async pipeline | ING-001, 015 | Document reaches Completed asynchronously | TBD | TBD |

### Module 5 — Search (`SRCH`)

| Capability | Requirement IDs | Acceptance criterion | Issue | Test |
|---|---|---|---|---|
| Search types | SRCH-001…004 | Lexical/semantic/hybrid return relevant results | TBD | TBD |
| Filters | SRCH-005 | Filters narrow correctly | TBD | TBD |
| Pipeline & scoping | SRCH-006, 010 | Non-member retrieval denied | TBD | TBD |
| Result metadata | SRCH-007 | Results include origin reference | TBD | TBD |
| Shared retrieval | SRCH-009 | Assistant/Research reuse same path | TBD | TBD |

### Module 6 — Assistant (`ASSIST`)

| Capability | Requirement IDs | Acceptance criterion | Issue | Test |
|---|---|---|---|---|
| Conversation mgmt | ASSIST-001, 002 | Create/rename/delete, history | TBD | TBD |
| Scope selection | ASSIST-003 | Scope respected in retrieval | TBD | TBD |
| RAG + streaming | ASSIST-004, 005 | Progressive grounded answer | TBD | TBD |
| Citations | ASSIST-006, 007 | Every citation resolves; no fabrication | TBD | TBD |
| Grounding/uncertainty | ASSIST-008, 011 | Insufficient evidence → stated | TBD | TBD |
| Safety | ASSIST-012…015 | Injection resisted; permissions respected | TBD | TBD |

### Module 7 — Research (`RES`)

| Capability | Requirement IDs | Acceptance criterion | Issue | Test |
|---|---|---|---|---|
| Initiation/plan | RES-001, 002 | Reviewable plan produced | TBD | TBD |
| Internal/external search | RES-003, 004 | Sources preserved with metadata | TBD | TBD |
| Bounded execution | RES-005, 006, 016 | Stops at limits with limitations | TBD | TBD |
| Source verification | RES-007, 008 | Facts/inferences/conflicts distinguished | TBD | TBD |
| Report + history | RES-009…011 | Structured report listed in history | TBD | TBD |
| Safety | RES-013…015 | No fabricated URLs; injection ignored | TBD | TBD |

### Module 8 — Workflows (`WF`)

| Capability | Requirement IDs | Acceptance criterion | Issue | Test |
|---|---|---|---|---|
| Management | WF-002…004 | Create/activate/manual run | TBD | TBD |
| Triggers | WF-005, 006 | Schedule/event triggers start runs | TBD | TBD |
| Steps | WF-007, 008 | Supported steps execute | TBD | TBD |
| Execution | WF-011, 015 | Ordered async execution with state | TBD | TBD |
| Reliability | WF-012…014, 016 | Idempotent retries; versioned runs | TBD | TBD |
| History/retry | WF-009, 010 | History visible; retry eligible | TBD | TBD |

### Module 9 — Analytics (`AN`)

| Capability | Requirement IDs | Acceptance criterion | Issue | Test |
|---|---|---|---|---|
| Product usage | AN-001 | Counts visible per workspace | TBD | TBD |
| AI usage | AN-002 | Tokens/cost visible where available | TBD | TBD |
| Operational | AN-003 | Dashboards show latency/errors/queue | TBD | TBD |
| Limits | AN-004, 005 | Limit warning delivered | TBD | TBD |
| Separation | AN-006 | Product vs operational distinct | TBD | TBD |

### Module 10 — Integrations (`INT`)

| Capability | Requirement IDs | Acceptance criterion | Issue | Test |
|---|---|---|---|---|
| Infrastructure | INT-001, 002 | Providers used behind adapters | TBD | TBD |
| User-facing (future) | INT-003, 004 | Connect/import/status/revoke | TBD | TBD |
| Security | INT-005…007 | No tokens in browser/logs | TBD | TBD |

### Module 11 — Security & Governance (`SEC`)

| Capability | Requirement IDs | Acceptance criterion | Issue | Test |
|---|---|---|---|---|
| Access control | SEC-001, 002 | Cross-workspace access denied everywhere | TBD | TBD |
| Audit | SEC-003, 004 | Listed actions audited | TBD | TBD |
| Privacy | SEC-005 | Deletion spans derived data | TBD | TBD |
| AI security | SEC-006, 009 | Injection/leak controls hold | TBD | TBD |
| Ops controls | SEC-007 | Quotas/rate limits applied | TBD | TBD |

### Module 12 — Notifications (`NOTIF`)

| Capability | Requirement IDs | Acceptance criterion | Issue | Test |
|---|---|---|---|---|
| Events | NOTIF-001 | Listed events notify | TBD | TBD |
| Channels | NOTIF-002, 005 | In-app + async email | TBD | TBD |
| Management | NOTIF-003, 006 | View/read/preferences | TBD | TBD |
| Privacy | NOTIF-004 | No sensitive contents | TBD | TBD |

---

## 3. Cross-module (product-wide) requirements

Source §18 requirements are enforced primarily by SEC-* and reflected in every module:

| Product-wide requirement | Owning PRD requirement |
|---|---|
| Multi-tenancy / isolation | SEC-001, SEC-002; WS-016, WS-017 |
| Asynchronous processing | ING-015; WF-015; RES-005 |
| Reliability / idempotency | ING-012; WF-012; NOTIF-005 |
| AI quality / grounding | ASSIST-006…008; RES-007, 008 |
| Security | SEC-001…010 |

---

## 4. Open decisions affecting traceability

Requirements tagged `Open` cannot be fully traced to tests until decided:
AUTH-020 (Q21), WS-022…024 (decided 2026-12-06), KH-022…024 (Q3, Q2), ASSIST-016…019 (Q5–Q8),
RES-017, 018 (Q9, Q10), WF-018…020 (Q11–Q13), AN-008…010 (Q14, Q17, Q18), INT-008 (Q16),
SEC-011 (Q15). See [`ASSUMPTIONS_AND_OPEN_QUESTIONS.md`](./ASSUMPTIONS_AND_OPEN_QUESTIONS.md).

> **Resolved 2026-12-06:** Q1, Q4, Q19 (WS-022…024) are decided. AUTH-020's auth-method question is
> re-identified as **Q21** (previously mislabeled `Q16`, which is the initial-integrations question).

> **Resolved 2026-12-09 (PRD-01 module grilling):** Q21 amended — credentials are email + password with
> Google and GitHub consumer sign-in, with a hybrid session/token strategy (ADR-010 accepted; ADR-019
> added). PRD-01 now carries AUTH-001…027; AUTH-011 (profile image) and email change are deferred. Q15
> keeps a documented account-deletion default. Remaining `Open` tags above are unchanged.
