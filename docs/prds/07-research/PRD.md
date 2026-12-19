# PRD-07 — AI Research Agent

Draft for review · [Decision register](../../planning/ASSUMPTIONS_AND_OPEN_QUESTIONS.md) · Q9, Q10, Q20, Q14, Q15

## First release

Initiation, planning, internal + external search, source collection, evidence synthesis, report generation,
history, and review (RES-001…016). External-search depth (Q9) and plan approval (Q10) are decided for
Phase 7.

## Requirements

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

## Rules

- Execution is bounded (iterations, time, cost); no unbounded loops (RES-006/016).
- Web content is untrusted; it cannot override instructions (RES-013).
- Every claim in a report must distinguish supported vs. inferred vs. unverified (RES-008).
- Source references are preserved; URLs/evidence are never fabricated (RES-015).
- A source's presence does not prove every claim associated with it (source §10.2F).
- Research is workspace-scoped and permission-aware (PRD-02/05).

## Acceptance cases

- A user can submit a question, review a plan, and receive a structured report.
- Every report source resolves to a real URL/document with preserved metadata.
- The agent never outputs a fabricated URL (verified by validating all URLs).
- Conflicting evidence is surfaced as a conflict.
- Execution stops at configured limits and reports limitations.
- A completed research task is listed in history with status, sources, and report.

## Security and privacy

- External content untrusted; injection resisted (RES-013, PRD-11).
- Tools limited to authorized resources; tool args validated (RES-015).
- Execution bounded to control cost and abuse (RES-016).
- Research data handling follows retention/privacy policy (Q15).
