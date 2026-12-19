# PRD-12 — Notifications and Activity

Draft for review · [Decision register](../../planning/ASSUMPTIONS_AND_OPEN_QUESTIONS.md) · Q14, Q15

## First release

In-app + email notifications for the listed events; view/read/preferences; asynchronous email with failure
tracking (NOTIF-001…006).

## Requirements

| ID | Requirement | Class |
|---|---|---|
| NOTIF-001 | Notification events include workspace invitation, document processing completed/failed, research completed/failed, workflow completed/failed, usage-limit warning, and important workspace activity. | Confirmed |
| NOTIF-002 | Channels include in-app notifications and email; additional channels may be added later. | Confirmed |
| NOTIF-003 | Users can view notifications, mark one/t all as read, configure supported preferences, and open the related resource. | Confirmed |
| NOTIF-004 | Notifications do not contain sensitive document contents unless explicitly required and safely handled. | Confirmed |
| NOTIF-005 | Email delivery is asynchronous where appropriate; delivery failures are tracked. | Confirmed |
| NOTIF-006 | In-app notifications are stored and retrieved; real-time transport is introduced only when UX requires. | Confirmed |

## Rules

- Notifications reflect events owned by other modules; they do not originate business events (NOTIF-001).
- Notifications never carry sensitive document contents by default (NOTIF-004, PRD-11).
- Notification records are workspace/user scoped; users see only their own (PRD-02).
- Email delivery is asynchronous and retried within bounds (NOTIF-005).

## Acceptance cases

- An invited user receives an in-app and email notification and can accept from it.
- A document that finishes processing generates a completion notification; a failure generates a failure
  notification.
- A user can mark notifications read and configure preferences.
- Notifications contain no sensitive document contents.
- Clicking a notification opens the related resource only if the user is authorized.

## Security and privacy

- Notifications are user/workspace scoped; no cross-user leakage (PRD-11).
- No sensitive document contents by default (NOTIF-004).
- Opening a resource re-checks authorization (PRD-02/11).
