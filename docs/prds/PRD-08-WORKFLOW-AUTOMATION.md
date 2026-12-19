# PRD-08 — Workflow Automation

**Document Type:** Product Requirements Document
**Module:** 8 — Workflow Automation
**Prefix:** WF
**Status:** Draft for Review (condensed 2026-12-19)
**Source of Truth:** [../product/MINDFLOW_PRODUCT_KNOWLEDGE.md](../product/MINDFLOW_PRODUCT_KNOWLEDGE.md)
**Related:** [PRD-04](./PRD-04-DOCUMENT-INGESTION.md), [PRD-05](./PRD-05-SEARCH-AND-RETRIEVAL.md), [PRD-07](./PRD-07-AI-RESEARCH-AGENT.md)
**Slices:** none yet — write just-in-time before building ([../../WORKFLOW.md](../../WORKFLOW.md) §5.3)

> **Deferred module.** Not in the current build set (PRD 01–07, 09). Kept for reference; build later.

---

## Scope

Users create and execute reusable workflows that automate repetitive knowledge tasks — turning individual AI
capabilities into repeatable, observable processes. It does **not** aim to be a general-purpose automation
platform, and a visual builder is future.

## Functional requirements

| ID | Requirement | Class |
|---|---|---|
| WF-001 | A workflow consists of trigger, input, steps, conditions, actions, execution state, output, and execution history. | Confirmed |
| WF-002 | Users can create, name, describe, configure (triggers/steps), and save workflows. | Confirmed |
| WF-003 | Users can activate or deactivate workflows. | Confirmed |
| WF-004 | Users can execute workflows manually. | Confirmed |
| WF-005 | Scheduled triggers execute per configured schedule. | Confirmed |
| WF-006 | Event-based triggers start on supported events (uploaded, processing complete, research complete, etc.), introduced incrementally. | Confirmed |
| WF-007 | Step types include: AI text generation, document summarization, classification, extraction, knowledge search, research, conditional branch, output generation, notification. | Confirmed |
| WF-008 | The initial release supports a limited useful set of steps, not a complete automation platform. | Confirmed |
| WF-009 | Users can view execution history and inspect results. | Confirmed |
| WF-010 | Users can retry eligible failed executions. | Confirmed |
| WF-011 | Execution: validate workflow → validate inputs → create execution record → run steps in order → store intermediate state → evaluate conditions → handle failures → persist outputs → mark completion/failure → notify where configured. | Confirmed |
| WF-012 | Executions are isolated; retried steps avoid duplicate side effects. | Confirmed |
| WF-013 | Execution has time and resource limits. | Confirmed |
| WF-014 | Failures are visible. | Confirmed |
| WF-015 | Long-running workflows run asynchronously. | Confirmed |
| WF-016 | Workflow versions are handled so edits do not silently corrupt already-running executions. | Confirmed |
| WF-017 | Sensitive actions require appropriate authorization and potentially human approval. | Confirmed |
| WF-018 | First supported trigger types are open. | Open (Q11) |
| WF-019 | Whether users can create workflows from templates before a visual builder exists is open. | Open (Q12) |
| WF-020 | Mandatory first-release workflow steps are open. | Open (Q13) |
| WF-021 | Visual builder, drag-and-drop, parallel execution, templates, advanced branching, human approval steps, external integrations, sharing, and version management are future. | Future |

## MVP boundary

Creation, trigger/step configuration, save, activate/deactivate, manual execution, selected event triggers, a
limited step set, async execution, history, and failure/retry handling (WF-001…017). Trigger/step specifics
(Q11/Q13) decided for the deferred phase.

## Open questions

Q11 (triggers), Q12 (templates), Q13 (steps), Q14 (execution limits).

## Dependencies

Requires PRD-03/04/05 (knowledge/processing/search steps), PRD-06/07 (AI/research steps), PRD-02 (authorization).

---

> **Condensed 2026-12-19.** Prior full text preserved at
> [../_archive/prds/PRD-08-WORKFLOW-AUTOMATION.md](../_archive/prds/PRD-08-WORKFLOW-AUTOMATION.md).

