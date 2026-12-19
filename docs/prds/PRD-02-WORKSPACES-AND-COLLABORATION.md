# PRD-02 — Workspaces and Collaboration

**Document Type:** Product Requirements Document
**Module:** 2 — Workspaces and Collaboration
**Prefix:** WS
**Status:** Draft for Review (condensed 2026-12-19)
**Source of Truth:** [../product/MINDFLOW_PRODUCT_KNOWLEDGE.md](../product/MINDFLOW_PRODUCT_KNOWLEDGE.md)
**Related:** [PRD-01](./PRD-01-AUTH-AND-USER-MANAGEMENT.md), [PRD-11](./PRD-11-ADMINISTRATION-SECURITY-AND-GOVERNANCE.md)
**Slices:** none yet — write just-in-time before building ([../../WORKFLOW.md](../../WORKFLOW.md) §5.3)

---

## Scope

Workspaces are the organizational **and security** boundary for all knowledge, resources, and AI features.
This module owns workspace creation, switching, settings, membership, roles, and the authorization context
every other module depends on. It does **not** own resource content (KH/ING/SRCH/ASSIST/RES) or
authentication mechanics (PRD-01).

**First release (decided):** individual-first, owner-only surface, built on the full team model's
structural foundation (tenant boundary, membership schema, four-role enum enforced server-side).
Invitations, member management, role UI, ownership transfer, and deletion safeguards are **on hold**.

## Functional requirements

| ID | Requirement | Class |
|---|---|---|
| WS-001 | Users can create a workspace with a name and optional description. | Confirmed |
| WS-002 | Workspace creation assigns an owner and initializes settings. | Confirmed |
| WS-003 | Users can be provided a default workspace experience. | Confirmed |
| WS-004 | Users belonging to multiple workspaces can switch the active workspace. | Confirmed |
| WS-005 | The active workspace determines the authorization context for subsequent operations. | Confirmed |
| WS-006 | Workspace settings include name, description, preferences, member management, default access settings, and usage info. | Confirmed |
| WS-007 | Authorized users can invite members and send invitations. | Confirmed |
| WS-008 | Authorized users can view, resend, and revoke pending invitations. | Confirmed |
| WS-009 | Authorized users can remove members. | Confirmed |
| WS-010 | The system supports roles: Owner, Admin, Member, Viewer. | Confirmed |
| WS-011 | Owner: full control — manage admins/members, settings, resources; transfer ownership where supported; delete workspace subject to safeguards. | Confirmed |
| WS-012 | Admin: manage members per policy, shared knowledge/resources, permitted settings, administrative info. | Confirmed |
| WS-013 | Member: create/manage permitted resources, use AI features, create research/workflows where authorized, access shared resources per permissions. | Confirmed |
| WS-014 | Viewer: read permitted resources and outputs; cannot modify or administer. | Confirmed |
| WS-015 | Every workspace has an owner. | Confirmed |
| WS-016 | Every workspace resource has a clear workspace association. | Confirmed |
| WS-017 | Users must not access resources merely by guessing their IDs. | Confirmed |
| WS-018 | Removing a member revokes their access to workspace resources. | Confirmed |
| WS-019 | Ownership transfer and workspace deletion require safeguards. | Confirmed |
| WS-020 | The design allows resource-level permissions to be added later (documents, collections, reports, workflows). | Confirmed |
| WS-021 | Collaboration capabilities: shared collections, research reports, AI conversations, workflow templates, ownership/attribution, activity history. | Confirmed |
| WS-022 | First release is owner-only on the full team model's structural foundation; invitations and member management on hold. | Decided (Q1) |
| WS-023 | Documents are shared workspace-wide by default; per-resource visibility controls deferred (designed-for, WS-020). | Decided (Q4) |
| WS-024 | First-release collaboration is individual / shared-knowledge only; shared conversations and workflow templates deferred. | Decided (Q19) |

## MVP boundary

Workspace creation, ownership, switching, settings, and strict workspace-scoped isolation — exposed as an
owner-only surface (WS-001…006, WS-010…017, WS-019…020). The four roles exist in the data model and are
enforced server-side; only Owner is reachable until membership ships. Default sharing is workspace-wide (Q4).

## Open questions

Q1/Q4/Q19 decided (see the decision register). No blocking open question for the MVP slice.

## Dependencies

Requires PRD-01 (identity/membership). Every other module depends on this module for its authorization scope.

---

> **Condensed 2026-12-19.** Prior full text preserved at
> [../_archive/prds/PRD-02-WORKSPACES-AND-COLLABORATION.md](../_archive/prds/PRD-02-WORKSPACES-AND-COLLABORATION.md).

