# PRD-07 — AI Research Agent

**Document Type:** Product Requirements Document
**Module:** 7 — AI Research Agent
**Prefix:** RES
**Status:** Draft for Review (condensed 2026-12-19)
**Source of Truth:** [../product/MINDFLOW_PRODUCT_KNOWLEDGE.md](../product/MINDFLOW_PRODUCT_KNOWLEDGE.md)
**Related:** [PRD-05](./PRD-05-SEARCH-AND-RETRIEVAL.md), [PRD-06](./PRD-06-AI-KNOWLEDGE-ASSISTANT.md)
**Slices:** none yet — write just-in-time before building ([../../WORKFLOW.md](../../WORKFLOW.md) §5.3)

---

## Scope

A **multi-step investigation** using internal knowledge and external sources, moving from a research
question to a structured, evidence-supported report. It plans, searches, evaluates, and synthesizes. It does
**not** own retrieval (PRD-05) and does not take unrestricted autonomous action on external systems.

## Functional requirements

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

## MVP boundary

Initiation, planning, internal + external search, source collection, evidence synthesis, report generation,
history, and review (RES-001…016). External-search depth (Q9) and plan approval (Q10) decided at slice time.

## Open questions

Q9 (external search depth), Q10 (plan approval), plus execution limits (Q14) and retention (Q15).

## Dependencies

Requires PRD-05 (internal retrieval), PRD-06 (grounding patterns), PRD-02 (authorization), external web search.

---

> **Condensed 2026-12-19.** Prior full text preserved at
> [../_archive/prds/PRD-07-AI-RESEARCH-AGENT.md](../_archive/prds/PRD-07-AI-RESEARCH-AGENT.md).

