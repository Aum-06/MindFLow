# PRD-08 — Workflow Automation

**Document Type:** Product Requirements Document
**Module:** 8 — Workflow Automation
**Prefix:** `WF`
**Status:** Draft for Review
**Source of Truth:** [`../product/MINDFLOW_PRODUCT_KNOWLEDGE.md`](../product/MINDFLOW_PRODUCT_KNOWLEDGE.md) §11
**Related:** [PRD-04](./PRD-04-DOCUMENT-INGESTION.md), [PRD-05](./PRD-05-SEARCH-AND-RETRIEVAL.md), [PRD-07](./PRD-07-AI-RESEARCH-AGENT.md), [PRD-11](./PRD-11-ADMINISTRATION-SECURITY-AND-GOVERNANCE.md)

---

## 1. Overview

Workflow Automation lets users create and execute reusable workflows that automate repetitive
knowledge-related tasks — turning individual AI capabilities into repeatable, observable processes
(e.g., summarize new documents, classify information, generate research reports, chain several AI steps).

## 2. Problem statement

Users repeat knowledge tasks manually. Automating them requires a controlled execution model with
triggers, ordered steps, conditions, observable state, history, and safe retries — without a fragile,
unbounded automation platform.

## 3. Goals

- Create, configure, save, activate/deactivate workflows.
- Support manual (and, incrementally, scheduled/event) triggers.
- Support a limited, useful set of step types.
- Execute asynchronously with visible state, history, and safe retries.
- Preserve already-running executions when a workflow is edited.

## 4. Non-goals

- A complete general-purpose automation platform.
- A visual drag-and-drop builder in the first release (future).
- Parallel execution in the first release (future).
- Unbounded/autonomous external actions.

## 5. Target users and personas

Team Member, Researcher/Analyst, and Workspace Administrator (understanding executions). See
[`../product/USER_PERSONAS.md`](../product/USER_PERSONAS.md).

## 6. User stories

- As a user, I can create and name a workflow with a trigger and steps.
- As a user, I can run a workflow manually and watch its status.
- As a user, I can view execution history and inspect results.
- As a user, I can retry eligible failed executions.
- As a user, editing a workflow does not corrupt executions already running.

## 7. Functional requirements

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

## 8. Business rules

- Executions are isolated from each other (WF-012); one execution's failure does not corrupt another.
- Retried steps produce no duplicate side effects (WF-012).
- An execution runs against the workflow **version** captured at execution time (WF-016).
- Every execution has time and resource limits (WF-013).
- Consequential/sensitive actions require authorization and possibly human approval (WF-017, PRD-11).
- Workflows are workspace-scoped and role-aware (PRD-02).

## 9. User journeys and workflows

**Create + run (source §16.5):** open Workflow Automation → create workflow → select trigger → configure
steps → save/activate → manual run or wait for trigger → async execution → view status → review output →
inspect failures/retry.

## 10. Permissions and authorization expectations

- Creating/editing/executing workflows follows workspace roles (PRD-02).
- A workflow runs **within the owner's/workspace's authorization**, never with broader privileges.
- Step types that read knowledge use the same authorization as interactive use (PRD-05).
- Sensitive actions require authorization and possibly approval (WF-017).

## 11. States and lifecycle behavior

Workflow: draft → active → inactive. Execution: queued → running → (step-level states) → completed /
failed / cancelled. Step executions track individual status. Editing a workflow creates a new version;
in-flight executions retain their original version (WF-016).

## 12. Error and edge-case handling

- Invalid workflow/inputs → rejected before execution with clear reason (WF-011).
- Step failure → recorded; retryable vs. non-retryable classification; eligible retry supported (WF-010).
- Duplicate execution request → idempotency prevents duplicate side effects (WF-012).
- Limit exceeded → execution stopped and marked failed with reason (WF-013).
- Workflow edited mid-execution → running execution unaffected (WF-016).
- Provider unavailable → step fails with visible error (Q20).

## 13. Dependencies on other modules

| Depends on | Why |
|---|---|
| PRD-03/04/05 | Knowledge, processing, and search steps. |
| PRD-06/07 | AI generation and research steps. |
| PRD-02 Workspaces | Authorization; ownership/attribution. |
| PRD-11 Security | Approvals, limits, audit, tool safety. |
| PRD-12 Notifications | Completion/failure notifications. |
| PRD-09 Analytics | Execution counts, cost, latency. |

## 14. Functional acceptance criteria

- A user can create a workflow with a manual trigger and at least one step and run it successfully.
- Execution history shows status, output, and failures.
- A retried failed execution produces no duplicate side effects.
- Editing a workflow does not change the outcome of an already-running execution.
- A step that exceeds limits causes a visible, correctly-classified failure.
- Events (e.g., document processed) can start a workflow where the trigger is enabled.

## 15. Non-functional requirements

- Executions run asynchronously with bounded time/resource use.
- Intermediate state is persisted where needed to support recovery.
- Execution duration, throughput, and failure counts are measured (PRD-09).
- Retries are bounded with backoff.

## 16. Analytics and observability requirements

- Events: `workflow_created`, `workflow_executed`, `workflow_execution_completed`, `workflow_execution_failed`.
- Metrics: execution count, duration, failure rate, retries (PRD-09).
- Traces span trigger → steps → persistence (PRD-11).

## 17. Security and privacy considerations

- Executions inherit authorization; no privilege escalation via automation (WF-017, PRD-11).
- Sensitive actions require authorization/human approval.
- Step outputs follow retention/privacy policy (Q15).
- AI steps follow the same untrusted-content and citation rules as PRD-06/07.

## 18. MVP scope

Creation, naming, trigger/steps configuration, save, activate/deactivate, manual execution, selected
event triggers, a limited step set, async execution, history, and failure/retry handling (WF-001…017).
Trigger and step specifics (Q11/Q13) are decided for Phase 8.

## 19. Future enhancements

- Visual/drag-and-drop builder, parallel execution, templates, advanced branching, human approval steps,
  external integrations, sharing, version management (WF-021).

## 20. Open questions and assumptions

| ID | Question | Impact | Approval |
|---|---|---|---|
| Q11 | First supported trigger types? | Trigger configuration and event plumbing. | Required |
| Q12 | Templates before a visual builder? | Creation UX. | Required |
| Q13 | Mandatory first-release workflow steps? | Step implementation scope. | Required |
| Q14 | Execution limits? | Cost/resource protection. | Required |

**Assumption:** The first release favors a small, well-defined step set over breadth to keep execution
reliable and observable.
