# MindFlow AI — User Journeys

**Document Type:** Product Documentation
**Status:** Draft for Review
**Source of Truth:** [`MINDFLOW_PRODUCT_KNOWLEDGE.md`](./MINDFLOW_PRODUCT_KNOWLEDGE.md) §16

Cross-module journeys showing how the modules combine into one coherent product. Each journey maps to
requirements in [`../prds/`](../prds/).

---

## Journey 1 — First-time user

**Persona:** Individual Knowledge Worker / new user
**Goal:** Get from zero to a grounded, cited answer.

1. User visits MindFlow AI.
2. User creates an account.
3. User completes onboarding.
4. User creates or joins a workspace.
5. User enters the workspace.
6. User uploads a document.
7. The document is processed (asynchronously).
8. The user sees the document in the Knowledge Hub.
9. The user opens the AI Assistant.
10. The user asks a question about the uploaded document.
11. The assistant returns an answer with citations.

**Requirements:** AUTH-*, WS-*, KH-*, ING-*, SRCH-*, ASSIST-*.
**Success signal:** The user reaches a cited answer without external help.

---

## Journey 2 — Knowledge management

**Persona:** Individual Knowledge Worker / Researcher
**Goal:** Build an organized, retrievable knowledge library.

1. User opens the Knowledge Hub.
2. User uploads multiple documents.
3. User organizes documents into folders or collections.
4. User assigns tags.
5. User searches for information.
6. User previews relevant documents.
7. User asks questions about selected knowledge.

**Requirements:** KH-*, ING-*, SRCH-*, ASSIST-*.

---

## Journey 3 — AI Assistant

**Persona:** Individual Knowledge Worker / Team Member
**Goal:** Get a grounded answer and inspect its sources.

1. User opens the Assistant.
2. User creates a conversation.
3. User selects a knowledge scope.
4. User asks a question.
5. System retrieves relevant content.
6. AI generates an answer (streamed).
7. User reviews citations.
8. User asks follow-up questions.
9. User provides feedback.

**Requirements:** ASSIST-*, SRCH-*.
**Key constraint:** citations must resolve to real sources; no fabrication.

---

## Journey 4 — Research

**Persona:** Researcher / Analyst
**Goal:** Produce an evidence-supported research report.

1. User opens Research.
2. User submits a research question.
3. User defines the research scope.
4. Agent creates a research plan.
5. Agent searches internal knowledge.
6. Agent searches external sources if enabled.
7. Agent evaluates collected information.
8. Agent identifies missing information.
9. Agent synthesizes findings.
10. Agent generates a report.
11. User reviews the report and references.
12. User saves or exports the report where supported.

**Requirements:** RES-*, SRCH-*.
**Key constraints:** bounded execution; sources preserved; no fabricated URLs/evidence.

---

## Journey 5 — Workflow automation

**Persona:** Team Member / Researcher
**Goal:** Automate a repeated knowledge task.

1. User opens Workflow Automation.
2. User creates a workflow.
3. User selects a trigger.
4. User configures workflow steps.
5. User saves and activates the workflow.
6. User starts a manual execution or waits for a configured trigger.
7. The system executes the workflow asynchronously.
8. The user views execution status.
9. The user reviews the output.
10. The user inspects failures or retries eligible executions.

**Requirements:** WF-*, NOTIF-*.
**Key constraints:** isolation; no duplicate side effects on retry; visible failures.

---

## Journey 6 — Team collaboration

**Persona:** Workspace Administrator / Team Member
**Goal:** Stand up a shared workspace with governed access.

1. Workspace owner creates a workspace.
2. Owner invites members.
3. Members accept invitations.
4. Admin assigns appropriate roles.
5. Members upload and organize shared knowledge.
6. Authorized members use shared knowledge.
7. Members create research and workflows according to permissions.
8. Administrators review membership and activity.

**Requirements:** WS-*, AUTH-*, SEC-*, NOTIF-*.

---

## Journey-to-phase mapping

| Journey | Earliest phase it becomes demonstrable |
|---|---|
| First-time user | Phase 2–5 (needs upload + Assistant for the cited answer) |
| Knowledge management | Phase 2 |
| AI Assistant | Phase 5 |
| Research | Phase 7 |
| Workflow automation | Phase 8 |
| Team collaboration | Phase 1 (basic) → later phases add shared resources |

See [`PRODUCT_ROADMAP.md`](./PRODUCT_ROADMAP.md).

---

## Open questions affecting journeys

- Assistant knowledge scopes (Q5) — affects Journey 3 step 3.
- Research plan approval before execution (Q10) — affects Journey 4 step 4.
- First workflow triggers (Q11, Q13) — affects Journey 5 steps 3 and 6.
- Attaching files directly to a conversation (Q8) — affects Journeys 1 and 3.
