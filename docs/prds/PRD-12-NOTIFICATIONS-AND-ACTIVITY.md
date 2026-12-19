# PRD-12 — Notifications and Activity

**Document Type:** Product Requirements Document
**Module:** 12 — Notifications and Activity
**Prefix:** NOTIF
**Status:** Draft for Review (condensed 2026-12-19)
**Source of Truth:** [../product/MINDFLOW_PRODUCT_KNOWLEDGE.md](../product/MINDFLOW_PRODUCT_KNOWLEDGE.md)
**Related:** [PRD-02](./PRD-02-WORKSPACES-AND-COLLABORATION.md), [PRD-04](./PRD-04-DOCUMENT-INGESTION.md), [PRD-07](./PRD-07-AI-RESEARCH-AGENT.md)
**Slices:** none yet — write just-in-time before building ([../../WORKFLOW.md](../../WORKFLOW.md) §5.3)

> **Deferred module.** Not in the current build set (PRD 01–07, 09). The auth-owned emails (verification/reset)
> ride inside PRD-01; the in-app notification center is deferred.

---

## Scope

Keeps users informed about important events and long-running operations. Notifications **communicate** events
owned by other modules; they do not own the events.

## Functional requirements

| ID | Requirement | Class |
|---|---|---|
| NOTIF-001 | Notification events include workspace invitation, document processing completed/failed, research completed/failed, workflow completed/failed, usage-limit warning, and important workspace activity. | Confirmed |
| NOTIF-002 | Channels include in-app notifications and email; additional channels may be added later. | Confirmed |
| NOTIF-003 | Users can view notifications, mark one/t all as read, configure supported preferences, and open the related resource. | Confirmed |
| NOTIF-004 | Notifications do not contain sensitive document contents unless explicitly required and safely handled. | Confirmed |
| NOTIF-005 | Email delivery is asynchronous where appropriate; delivery failures are tracked. | Confirmed |
| NOTIF-006 | In-app notifications are stored and retrieved; real-time transport is introduced only when UX requires. | Confirmed |

## MVP boundary

In-app + email notifications for the listed events; view/read/preferences; asynchronous email with failure
tracking (NOTIF-001…006).

## Open questions

Q14 (which limit warnings), Q15 (notification retention).

## Dependencies

Depends on events from PRD-02/04/07/08/09; privacy from PRD-11; email provider from PRD-10.

---

> **Condensed 2026-12-19.** Prior full text preserved at
> [../_archive/prds/PRD-12-NOTIFICATIONS-AND-ACTIVITY.md](../_archive/prds/PRD-12-NOTIFICATIONS-AND-ACTIVITY.md).

