# PRD-02 — Workspaces and Collaboration

Individual demo scope approved 2026-12-26; implementation slices require separate review · [Product knowledge §5](../../product/MINDFLOW_PRODUCT_KNOWLEDGE.md) · [Decision register](../../planning/ASSUMPTIONS_AND_OPEN_QUESTIONS.md) · Q1, Q4, Q18, Q19, Q21

## First release

Workspace creation, ownership, switching, applicable settings, and strict workspace-scoped isolation
(WS-001…006, WS-010–017, WS-020, WS-022–024) — exposed as an **owner-only** surface. WS-006 and
WS-011–013 also describe later team capabilities; those portions are not required in the demo. The four roles (WS-010) exist in the data
model and are enforced server-side, but only Owner is reachable until membership ships. Invitations,
member management, role assignment, ownership transfer, and deletion safeguards (WS-007–009, WS-018–019) are
**on hold**; collaboration features (WS-021) are deferred (Q19). The *first* implementation establishes
clear workspace-level isolation and authorization, so the held features are additive later.

Document access is workspace-wide by default; resource-level visibility controls, shared conversations
and shared workflow templates are deferred (Q4, Q19). The content of workspace usage information remains
open (Q18), and initial usage visibility is planned with PRD-09.

For the individual demo, workspace settings allow the Owner to edit the workspace name and optional
description. Other workspace preferences and default access settings are deferred; member management
remains on hold and usage information is planned with PRD-09 (Q1 settings amendment).
On return in the same browser, restore the signed-in user's last-used workspace in that browser only if
the user still has access. A
browser without a remembered selection shows the available workspaces for selection, or prompts creation
if there are none. Apply the same fallback if the remembered workspace is no longer accessible (Q1
workspace restoration amendment). A workspace service failure is an error, not an empty list.
After successful creation, the new workspace becomes active (Q1 creation amendment).
The demo opens a simple workspace home showing its name and indicating that knowledge features are
forthcoming. PRD-03 supplies the Knowledge Hub later (Q1 workspace home amendment).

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
- Successful workspace creation opens the new workspace as the active workspace (WS-001–005).
- Restore the browser's last-used workspace on return only after confirming current access (WS-004–005).
- When member removal is delivered, it immediately revokes workspace access (WS-018).
- When ownership transfer or deletion is delivered, it requires safeguards; deletion must not orphan or destroy shared data
  without explicit handling (WS-019).
- Roles are workspace-scoped; a user's role in one workspace does not affect another.

## Acceptance cases

- A user can create a workspace and is recorded as owner.
- After creating an additional workspace, the user enters it as the active workspace and can switch back.
- A newly created workspace opens a home showing its name and clearly indicating that knowledge
  features are forthcoming; it does not present those features as available.
- A newly authenticated user has no automatically created workspace. After submitting a valid
  workspace name, the workspace is created with that user as its owner.
- Only Owner is reachable through the demo. Use test memberships to verify server-side permissions for all four roles, including denial of writes by a Viewer.
- A user in two workspaces sees only the active workspace's resources after switching.
- A returning user with access to their last-used workspace in that browser resumes there. If no
  selection is remembered for that user, or they no longer have access to it, the user sees available
  workspaces for selection or a creation prompt if none are available.
- If available workspaces cannot be loaded, show an actionable error rather than claiming there are none.
- A non-member cannot access a workspace resource even with a valid resource ID.
- An owner can change the workspace name and add, change or clear its optional description; saved
  changes persist. Held member-management and role-assignment controls are not exposed in the demo.

### After the individual demo (Q1)

- Another user can be invited, accept, and gain role-appropriate access.
- Removing a member revokes access to all workspace resources.
- The last owner cannot be removed without a transfer.

## Security and privacy

- Workspace is the tenant boundary; cross-workspace access is always denied by default (PRD-11).
- Authorization is server-side only; the client cannot assert membership or role.
- When invitations ship, their tokens are single-use, expiring, and not logged.
- When role changes and removals ship, they are auditable.

## Dependencies and open choices

- [PRD-01](../01-authentication/PRD.md) authenticates the user and hands off to workspace selection;
  PRD-02 owns first-workspace creation and Owner membership (AUTH-015, WS-003).
- [PRD-03](../03-knowledge-hub/PRD.md) owns knowledge resources; workspace-wide document access
  follows WS-023. The initial workspace home does not depend on the Hub being delivered. Resource
  modules enforce the workspace boundary on their own operations.
- [PRD-09](../09-analytics/PRD.md) owns usage visibility and limits. Q18 remains open on which
  product analytics workspace administrators can see; do not treat a specific dashboard as decided.
- [PRD-11](../11-security/PRD.md) owns broader security and governance requirements. Workspace
  authorization is enforced on the server; authentication alone does not grant workspace access.
