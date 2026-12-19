# PRD-08 — Workflow Automation

Draft for review · [Decision register](../../planning/ASSUMPTIONS_AND_OPEN_QUESTIONS.md) · Q11, Q12, Q13, Q14

## First release

Creation, naming, trigger/steps configuration, save, activate/deactivate, manual execution, selected
event triggers, a limited step set, async execution, history, and failure/retry handling (WF-001…017).
Trigger and step specifics (Q11/Q13) are decided for Phase 8.

## Requirements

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

## Rules

- Executions are isolated from each other (WF-012); one execution's failure does not corrupt another.
- Retried steps produce no duplicate side effects (WF-012).
- An execution runs against the workflow **version** captured at execution time (WF-016).
- Every execution has time and resource limits (WF-013).
- Consequential/sensitive actions require authorization and possibly human approval (WF-017, PRD-11).
- Workflows are workspace-scoped and role-aware (PRD-02).

## Acceptance cases

- A user can create a workflow with a manual trigger and at least one step and run it successfully.
- Execution history shows status, output, and failures.
- A retried failed execution produces no duplicate side effects.
- Editing a workflow does not change the outcome of an already-running execution.
- A step that exceeds limits causes a visible, correctly-classified failure.
- Events (e.g., document processed) can start a workflow where the trigger is enabled.

## Security and privacy

- Executions inherit authorization; no privilege escalation via automation (WF-017, PRD-11).
- Sensitive actions require authorization/human approval.
- Step outputs follow retention/privacy policy (Q15).
- AI steps follow the same untrusted-content and citation rules as PRD-06/07.
