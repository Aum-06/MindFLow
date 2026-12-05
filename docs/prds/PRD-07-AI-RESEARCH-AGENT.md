# PRD-07 — AI Research Agent

**Document Type:** Product Requirements Document
**Module:** 7 — AI Research Agent
**Prefix:** `RES`
**Status:** Draft for Review
**Source of Truth:** [`../product/MINDFLOW_PRODUCT_KNOWLEDGE.md`](../product/MINDFLOW_PRODUCT_KNOWLEDGE.md) §10
**Related:** [PRD-05](./PRD-05-SEARCH-AND-RETRIEVAL.md), [PRD-06](./PRD-06-AI-KNOWLEDGE-ASSISTANT.md), [PRD-11](./PRD-11-ADMINISTRATION-SECURITY-AND-GOVERNANCE.md)

---

## 1. Overview

The AI Research Agent performs a **multi-step investigation** using internal knowledge and external
sources, moving a user from a research question to a structured, evidence-supported report. Unlike the
Assistant, it plans, searches, evaluates, and synthesizes.

## 2. Problem statement

Research requires gathering from multiple sources, comparing evidence, and producing a structured,
traceable report. Doing this manually is slow; doing it with an unconstrained agent is unsafe, costly, and
unreliable. Users need a bounded, source-preserving research capability.

## 3. Goals

- Accept a research question and scope (internal, external, or both).
- Produce a reviewable research plan.
- Execute a bounded multi-step investigation.
- Preserve and distinguish sources; distinguish facts, inferences, and conflicts.
- Generate a structured report and keep research history.

## 4. Non-goals

- Owning retrieval (PRD-05) or report storage/organization beyond research records.
- Unrestricted autonomous action on external systems (out of scope).
- Replacing the Assistant for simple Q&A.

## 5. Target users and personas

Researcher/Analyst primarily; Team Member and Individual Knowledge Worker secondarily. See
[`../product/USER_PERSONAS.md`](../product/USER_PERSONAS.md).

## 6. User stories

- As a researcher, I can submit a research question and choose internal/external/both.
- As a researcher, I can review the research plan before results.
- As a researcher, I receive a structured report with traceable sources.
- As a researcher, I can revisit past research and review its sources.
- As a researcher, I can see where evidence conflicts or is uncertain.

## 7. Functional requirements

| ID | Requirement | Class |
|---|---|---|
| RES-001 | Users can enter a research question, add context, define objectives, select scope, and choose internal/external/both. | Confirmed |
| RES-002 | The agent breaks complex questions into smaller, reviewable subtasks (plan). | Confirmed |
| RES-003 | The agent searches the user's authorized Knowledge Hub, reusing shared retrieval (not a separate system). | Confirmed |
| RES-004 | The agent can search the web, retrieve pages, extract information, and preserve source URLs/titles/metadata. | Confirmed |
| RES-005 | Research executes in bounded multi-step form: plan → search → retrieve → evaluate → identify gaps → additional search → compare → synthesize → report. | Confirmed |
| RES-006 | Execution is bounded; uncontrolled agent loops are prevented. | Confirmed |
| RES-007 | Sources preserve URL, title, retrieval date, excerpt, supporting claims, and source type. | Confirmed |
| RES-008 | The system distinguishes directly supported claims, inferences, unverified statements, and conflicting sources. | Confirmed |
| RES-009 | A structured report is produced (question, summary, background, methodology, findings, analysis, comparisons, evidence, limitations, conflicts, conclusions, references), adapting to research type. | Confirmed |
| RES-010 | Users can view research history, open reports, inspect status, review sources, continue/rerun, and delete records where permitted. | Confirmed |
| RES-011 | Users can review generated reports (human review). | Confirmed |
| RES-012 | Execution states include Draft, Queued, Planning, Searching, Analyzing, Synthesizing, Completed, Failed, Cancelled. | Confirmed |
| RES-013 | External web content is untrusted; web pages are never treated as trusted system instructions. | Confirmed |
| RES-014 | Search results are not presented as verified facts without evaluation. | Confirmed |
| RES-015 | Tool calls are validated; the agent never fabricates URLs or evidence. | Confirmed |
| RES-016 | Cost and execution limits are enforced. | Confirmed |
| RES-017 | Which external search capabilities are needed for the first release is open. | Open (Q9) |
| RES-018 | Whether research plans require user approval before execution is open. | Open (Q10) |
| RES-019 | Report editing/approval/regeneration/export are future capabilities. | Future |

## 8. Business rules

- Execution is bounded (iterations, time, cost); no unbounded loops (RES-006/016).
- Web content is untrusted; it cannot override instructions (RES-013).
- Every claim in a report must distinguish supported vs. inferred vs. unverified (RES-008).
- Source references are preserved; URLs/evidence are never fabricated (RES-015).
- A source's presence does not prove every claim associated with it (source §10.2F).
- Research is workspace-scoped and permission-aware (PRD-02/05).

## 9. User journeys and workflows

**Research (source §16.4):** open Research → submit question → define scope → agent creates plan → searches
internal → searches external (if enabled) → evaluates → identifies gaps → synthesizes → generates report →
user reviews report and references → saves/exports where supported.

**Bounded loop:** iterate search/evaluate only while gaps remain and within limits; otherwise proceed to
synthesis.

## 10. Permissions and authorization expectations

- Internal search runs as the user and respects workspace/document permissions (RES-003).
- Only authorized sources appear in reports/citations.
- Users can view/delete only their permitted research records.
- Consequential actions (if any) require authorization/human approval (PRD-11).

## 11. States and lifecycle behavior

```
Draft → Queued → Planning → Searching → Analyzing → Synthesizing → Completed
                                                   ↘ Failed / Cancelled
```

State transitions are explicit; failures are recorded with diagnostics; cancellation is supported.
(BullMQ handles job dispatch; the internal agent control flow is architecture-level.)

## 12. Error and edge-case handling

- External provider unavailable → degrade to internal-only or fail clearly with status (Q20).
- No results for a subtask → recorded as a gap; agent adapts within limits.
- Conflicting sources → recorded as a conflict, not silently resolved (RES-008).
- Iteration/time/cost limit reached → stop and produce a partial report with explicit limitations (RES-006/016).
- Unresolvable source → excluded from citations (RES-015).
- Prompt injection in a web page → ignored (RES-013).

## 13. Dependencies on other modules

| Depends on | Why |
|---|---|
| PRD-05 Search & Retrieval | Shared internal retrieval. |
| PRD-06 Assistant | Shares grounding/citation patterns and provider stack. |
| PRD-02 Workspaces | Authorization context. |
| PRD-11 Security | Untrusted content, tool validation, limits, audit. |
| PRD-09 Analytics | Cost/usage/token tracking, source-quality evaluation. |
| PRD-12 Notifications | Research completed/failed notices. |
| PRD-10 Integrations | External web search provider. |

## 14. Functional acceptance criteria

- A user can submit a question, review a plan, and receive a structured report.
- Every report source resolves to a real URL/document with preserved metadata.
- The agent never outputs a fabricated URL (verified by validating all URLs).
- Conflicting evidence is surfaced as a conflict.
- Execution stops at configured limits and reports limitations.
- A completed research task is listed in history with status, sources, and report.

## 15. Non-functional requirements

- Research runs asynchronously with observable state.
- Execution limits (iterations, time, cost) are enforced.
- Research duration and provider failures are measured (targets set after baseline — not guessed).
- Long-running research survives worker restarts via persisted state (architecture-level).

## 16. Analytics and observability requirements

- Events: `research_created`, `research_plan_generated`, `research_completed`, `research_failed`.
- AI traces for planning/search/evaluation/synthesis (PRD-11).
- Token/cost tracking per research task (PRD-09).
- Source-quality and report-quality evaluations (PRD-09).

## 17. Security and privacy considerations

- External content untrusted; injection resisted (RES-013, PRD-11).
- Tools limited to authorized resources; tool args validated (RES-015).
- Execution bounded to control cost and abuse (RES-016).
- Research data handling follows retention/privacy policy (Q15).

## 18. MVP scope

Initiation, planning, internal + external search, source collection, evidence synthesis, report generation,
history, and review (RES-001…016). External-search depth (Q9) and plan approval (Q10) are decided for
Phase 7.

## 19. Future enhancements

- Report editing/approval/regeneration/export (RES-019).
- Deeper multi-source comparison and advanced orchestration.
- Additional external sources.

## 20. Open questions and assumptions

| ID | Question | Impact | Approval |
|---|---|---|---|
| Q9 | External search capabilities required for the first release? | Integration scope, cost. | Required |
| Q10 | Do research plans require user approval before execution? | Flow and cost control. | Required |
| Q20 | Behavior when a provider is unavailable? | Degradation/failure handling. | Required |
| Q14/Q15 | Research limits; retention of research records? | Limits and lifecycle. | Required |

**Assumption:** The first release favors a bounded, single-research-agent flow over complex multi-agent
orchestration (source §21 explicitly defers complex multi-agent architecture).
