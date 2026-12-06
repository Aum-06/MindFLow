# PRD-02 — Workspaces and Collaboration

**Document Type:** Product Requirements Document
**Module:** 2 — Workspace and Collaboration Management
**Prefix:** `WS`
**Status:** Draft for Review
**Source of Truth:** [`../product/MINDFLOW_PRODUCT_KNOWLEDGE.md`](../product/MINDFLOW_PRODUCT_KNOWLEDGE.md) §5
**Related:** [PRD-01](./PRD-01-AUTH-AND-USER-MANAGEMENT.md), [PRD-03](./PRD-03-KNOWLEDGE-HUB.md), [PRD-11](./PRD-11-ADMINISTRATION-SECURITY-AND-GOVERNANCE.md)

---

## 1. Overview

Workspaces are the organizational boundary for knowledge, users, resources, AI conversations, research,
and workflows — and a critical **security boundary**. This module owns workspace creation, switching,
settings, invitations, roles, and collaboration metadata. It owns **membership and the authorization
context** used by every other module.

## 2. Problem statement

Teams and individuals need one place to organize shared knowledge that is strictly isolated from unrelated
organizations. Access must be role-aware, workspace-scoped, and enforced server-side, without letting a
guessed resource ID grant access.

## 3. Goals

- Provide creation, ownership, switching, and settings for workspaces.
- Manage invitations and membership.
- Provide role-based access control (Owner/Admin/Member/Viewer).
- Guarantee strict workspace isolation for all resources.
- Enable collaboration around shared resources without real-time co-editing.

## 4. Non-goals

- Real-time collaborative editing (out of scope initially).
- Fine-grained resource-level permission system beyond workspace scope (designed-for, not required in v1).
- Resource content management itself (owned by the specific resource module).

## 5. Target users and personas

Team Member, Workspace Administrator, and individual users (default personal workspace). See
[`../product/USER_PERSONAS.md`](../product/USER_PERSONAS.md).

## 6. User stories

- As a user, I can create a workspace and become its owner.
- As a user in multiple workspaces, I can switch the active workspace.
- As an owner/admin, I can invite, resend, revoke, and remove members.
- As an owner/admin, I can assign roles.
- As a member, I see and use shared resources according to my role.
- As a viewer, I can read permitted resources but not modify them.

## 7. Functional requirements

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
| WS-022 | The first release targets individuals: the exposed surface is owner-only, built on the structural foundation of the full team model (tenant boundary, membership schema, four-role model + server-side enforcement). Invitations and member management are on hold. | Decided (Q1) |
| WS-023 | Documents are shared workspace-wide by default; per-resource visibility controls are deferred (designed-for, WS-020). | Decided (Q4) |
| WS-024 | First-release collaboration level is individual / shared-knowledge only; shared conversations and shared workflow templates are deferred. | Decided (Q19) |

## 8. Business rules

- Every workspace has exactly one owner at any time (WS-015).
- Every resource is workspace-scoped (WS-016); isolation is enforced on every access (WS-017).
- Switching the active workspace changes the authorization context (WS-005).
- Removing a member immediately revokes their workspace access (WS-018).
- Ownership transfer and deletion require safeguards; deletion must not orphan or destroy shared data
  without explicit handling (WS-019).
- Roles are workspace-scoped; a user's role in one workspace does not affect another.

## 9. User journeys and workflows

**Create + invite:** create workspace → become owner → invite member → member accepts → assign role →
member operates under that role.
**Switch:** user selects another workspace → active context updates → subsequent calls are authorized
against the new workspace.
**Remove:** owner/admin removes member → member's access revoked → shared resources persist.
**Transfer/Delete:** owner initiates transfer or deletion → safeguards evaluated → action applied.

## 10. Permissions and authorization expectations

| Action | Owner | Admin | Member | Viewer |
|---|---|---|---|---|
| Manage members/roles | ✔ | ✔ (per policy) | ✖ | ✖ |
| Manage workspace settings | ✔ | ✔ (permitted) | ✖ | ✖ |
| Manage shared knowledge/resources | ✔ | ✔ | ✔ (permitted) | ✖ |
| Use AI features | ✔ | ✔ | ✔ | read-only where applicable |
| Create research/workflows | ✔ | ✔ | ✔ (where authorized) | ✖ |
| Transfer ownership / delete workspace | ✔ | ✖ | ✖ | ✖ |
| Read permitted resources | ✔ | ✔ | ✔ | ✔ |

Every action is re-checked server-side against the active workspace and role; a resource ID is never proof
of authorization.

## 11. States and lifecycle behavior

| Entity | States |
|---|---|
| Workspace | Active → (Suspended) → Deletion-requested → Deleted |
| Membership | Invited → Active → Removed |
| Invitation | Pending → Accepted / Revoked / Expired |
| Role | Owner / Admin / Member / Viewer |

Workspace deletion is a safeguarded lifecycle operation (WS-019) considering resources with their own
lifecycles (PRD-03).

## 12. Error and edge-case handling

- Inviting an existing member → clear no-op/notice, no duplicate membership.
- Removing the last owner → blocked until ownership transfer.
- Switching to a workspace the user is not a member of → denied.
- Accessing a resource by ID from another workspace → denied (WS-017).
- Concurrent invitation accept and revoke → deterministic single outcome.

## 13. Dependencies on other modules

| Depends on | Why |
|---|---|
| PRD-01 Auth | Identity for membership; user lifecycle affects ownership. |
| PRD-11 Security | Authorization enforcement, audit, tenant isolation. |
| PRD-12 Notifications | Invitation emails and workspace activity notices. |
| PRD-03/05/06/07/08 | Those resources are workspace-scoped and honor roles. |

Every other module depends on this module for its authorization context.

## 14. Functional acceptance criteria

- A user can create a workspace and is recorded as owner.
- Another user can be invited, accept, and gain role-appropriate access.
- Removing a member revokes access to all workspace resources.
- A user in two workspaces sees only the active workspace's resources after switching.
- A non-member cannot access a workspace resource even with a valid resource ID.
- The last owner cannot be removed without a transfer.

## 15. Non-functional requirements

- Workspace isolation is enforced at the data layer and re-checked in background workers.
- Membership and role checks are consistent across API and worker execution.
- Invitation and membership operations are idempotent under retry.

## 16. Analytics and observability requirements

- Product events: `workspace_created`, `member_invited`, `invitation_accepted`, `member_removed`, `role_changed`.
- Audit events for membership/role/settings changes (PRD-11).
- No sensitive content in analytics.

## 17. Security and privacy considerations

- Workspace is the tenant boundary; cross-workspace access is always denied by default (PRD-11).
- Authorization is server-side only; the client cannot assert membership or role.
- Invitation tokens are single-use, expiring, and not logged.
- Role changes and removals are auditable.

## 18. MVP scope

Workspace creation, ownership, switching, settings, and strict workspace-scoped isolation (WS-001…006,
WS-010–017, WS-019–020) — exposed as an **owner-only** surface. The four roles (WS-010) exist in the data
model and are enforced server-side, but only Owner is reachable until membership ships. Invitations,
member management, role assignment, ownership transfer, and deletion safeguards (WS-007–009, WS-018) are
**on hold**; collaboration features (WS-021) are deferred (Q19). The *first* implementation establishes
clear workspace-level isolation and authorization, so the held features are additive later.

## 19. Future enhancements

- Resource-level permissions beyond workspace scope (WS-020).
- Shared workflow templates and advanced collaboration.
- Workspace-level policy configuration.

## 20. Open questions and assumptions

| ID | Question | Decision | Approval |
|---|---|---|---|
| Q1 | Individual vs. team model for the first release? | **Decided (2026-12-06):** individual-first, built on the full team model's structural foundation. | Done |
| Q4 | Auto-share to all members vs. visibility controls? | **Decided (2026-12-06):** workspace-wide by default; visibility controls deferred. | Done |
| Q19 | Level of collaboration in the first release? | **Decided (2026-12-06):** individual / shared-knowledge only. | Done |

**Assumption:** Workspace-level RBAC is the authorization unit for v1; resource-level permissions are
designed-for but deferred.

> **Note (2026-12-06):** The four roles (Owner/Admin/Member/Viewer, WS-010) are defined in the data model and
> enforced server-side from the start, but only **Owner** is reachable in the first release because
> invitations and member management are on hold. Admin/Member/Viewer become reachable when membership
> ships. This is intentional (foundation-first), not an omission.
