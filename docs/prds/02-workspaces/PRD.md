# PRD-02 — Workspaces and Collaboration

Draft for review · [Decision register](../../planning/ASSUMPTIONS_AND_OPEN_QUESTIONS.md) · Q1, Q4, Q19

## First release

Workspace creation, ownership, switching, settings, and strict workspace-scoped isolation (WS-001…006,
WS-010–017, WS-019–020) — exposed as an **owner-only** surface. The four roles (WS-010) exist in the data
model and are enforced server-side, but only Owner is reachable until membership ships. Invitations,
member management, role assignment, ownership transfer, and deletion safeguards (WS-007–009, WS-018) are
**on hold**; collaboration features (WS-021) are deferred (Q19). The *first* implementation establishes
clear workspace-level isolation and authorization, so the held features are additive later.

## Requirements

| ID | Requirement | Class |
|---|---|---|
| WS-001 | Users can create a workspace with a name and optional description. | Confirmed |
| WS-002 | Workspace creation assigns an owner and initializes settings. | Confirmed |
| WS-003 | A user with no workspaces is prompted to name and create their first personal workspace. Creation assigns the user as Owner. | Decided (Q1) |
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

## Rules

- Every workspace has exactly one owner at any time (WS-015).
- Every resource is workspace-scoped (WS-016); isolation is enforced on every access (WS-017).
- Switching the active workspace changes the authorization context (WS-005).
- Removing a member immediately revokes their workspace access (WS-018).
- Ownership transfer and deletion require safeguards; deletion must not orphan or destroy shared data
  without explicit handling (WS-019).
- Roles are workspace-scoped; a user's role in one workspace does not affect another.

## Acceptance cases

- A user can create a workspace and is recorded as owner.
- A newly authenticated user has no automatically created workspace. After submitting a valid
  workspace name, the workspace is created with that user as its owner.
- Only Owner is reachable through the demo. Use test memberships to verify server-side permissions for all four roles, including denial of writes by a Viewer.
- A user in two workspaces sees only the active workspace's resources after switching.
- A non-member cannot access a workspace resource even with a valid resource ID.

### After the individual demo (Q1)

- Another user can be invited, accept, and gain role-appropriate access.
- Removing a member revokes access to all workspace resources.
- The last owner cannot be removed without a transfer.

## Security and privacy

- Workspace is the tenant boundary; cross-workspace access is always denied by default (PRD-11).
- Authorization is server-side only; the client cannot assert membership or role.
- Invitation tokens are single-use, expiring, and not logged.
- Role changes and removals are auditable.
