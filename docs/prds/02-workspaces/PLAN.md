# Workspaces and Collaboration delivery plan

Planned against the individual demo scope approved 2026-12-26 · [Requirements](PRD.md) · [Architecture](../../architecture/OVERVIEW.md) · [Decision register](../../planning/ASSUMPTIONS_AND_OPEN_QUESTIONS.md)

The proposed order is S01 → S02 → S03; S04's settings scope is folded into S03. Each slice needs its own scope review before implementation. Review the relevant UI before implementing UI slices. IDs below share the WS prefix; partial coverage and foundations do not imply completion of later team capabilities. Dependencies are prerequisites, not approval.

| Slice | Outcome | IDs | Needs | State | PR / evidence |
| --- | --- | --- | --- | --- | --- |
| [S01](slices/S01-workspace-foundation.md) | Establish workspace ownership, membership and server-side authorization; create and list personal workspaces through an authenticated service. | 001–003 service, 005 foundation, 010–017 foundation, 020 foundation, 022 foundation | Merged PRD-01 S01/S02; development database | Merged | [PR #33](https://github.com/Aum-06/MindFLow/pull/33); CI, Security and [verification](slices/S01-workspace-foundation.md#verification-evidence) passed |
| [S02](slices/S02-first-workspace.md) | Connect the authenticated handoff to first-workspace creation and an honest workspace home. | 001–003, 005 partial, 011/015 partial, 022 partial, 024 partial | S01, merged PRD-01 S07, reviewed UI | Merged | [PR #35](https://github.com/Aum-06/MindFLow/pull/35); CI, security and [verification](slices/S02-first-workspace.md#verification-evidence) passed |
| [S03](slices/S03-workspace-switching.md) | Create and switch workspaces, restore the last accessible selection per browser, and let an Owner edit workspace name and description. | 001–005, 006/011/017/022 partial | S01, S02, reviewed UI | Merged | [PR #37](https://github.com/Aum-06/MindFLow/pull/37); CI, Security and [verification](slices/S03-workspace-switching.md#verification-evidence) passed |
| S04 | Workspace name and description settings, folded into S03; retained here for traceability. | 006/011/017/022 partial | S03 | Absorbed | No separate implementation or merge |

## Slice acceptance and shared foundations

| Slice | Independent evidence |
| --- | --- |
| S01 | An authenticated user creates a named workspace with optional description, initialized settings and exactly one Owner membership; a different user cannot list or access it by guessing an ID. Test all four role enforcement boundaries using test memberships, including Viewer write denial; only Owner is exposed in the demo. Database tests cover durable ownership and failed creation without partial ownership. |
| S02 | A signed-in user with no workspaces can create one and reach its home, which shows the name and accurately signals that knowledge features are forthcoming. A failed list is distinguishable from an empty list; signed-out users cannot create or view a workspace. Exercise responsive and keyboard-accessible flows. |
| S03 | A user creates a second workspace, enters it and switches back; the active context changes accordingly. A returning user resumes the last accessible selection for that user in that browser. Missing or inaccessible selections lead to a chooser or, with no accessible workspaces, a creation prompt; loading failure shows an error. Verify different users and browsers do not inherit each other's selections and inaccessible IDs do not grant access. An Owner changes the name and adds, changes or clears the description; changes persist. Unauthorized users and roles cannot change settings; invalid input and failed saves do not falsely report success. |

S01 provides the shared tenant boundary and role enforcement for the workspace operations delivered by this module. S02–S03 use that boundary rather than trusting browser selection or client-supplied role. The detailed permission matrix for operations in these slices is resolved and tested during slice planning; future resource operations remain owned by their modules. UI slices require desktop and mobile browser verification in addition to affected tests and `pnpm verify`.

## Dependencies and ownership

- [PRD-01](../01-authentication/PLAN.md) supplies authenticated identity, session checks and the merged S07 handoff. S01 does not depend on deferred email verification, password recovery or provider sign-in.
- [PRD-03](../03-knowledge-hub/PRD.md) owns document resources and WS-023's workspace-wide document access. Resource modules enforce their own workspace associations and access checks (WS-016/017); the workspace home does not depend on a delivered Knowledge Hub. Resource-level permissions remain designed for, not implemented (WS-020).
- [PRD-09](../09-analytics/PRD.md) owns usage visibility and limits; Q18 remains open. [PRD-11](../11-security/PRD.md) owns broader security and governance; workspace access is enforced now, without waiting for that module.
- The proposed graph has no cycle: auth foundations → S01 → S02 → S03 (including S04 settings); later resource modules consume the workspace boundary. Each slice should recheck its base and prerequisites before implementation.
- No new architectural decision is made by this delivery sequence. Select and review any consequential authorization, persistence or client-context design during slice planning; consult the architect for alternatives and record ADR status if warranted. Existing ADR-002 and ADR-003 remain accepted; ADR-001 remains proposed.

## Deferred and partial coverage

- WS-006 beyond name and description, including workspace preferences and default access settings, is deferred; member management is on hold and usage information belongs to PRD-09.
- WS-007–009 and WS-018 are on hold with invitations and member management. WS-019 and team-related parts of WS-011–013 remain on hold with ownership transfer and workspace deletion safeguards.
- WS-010–014 and WS-022 establish four-role enforcement for delivered operations, but non-Owner roles and role assignment are not reachable in the demo. Future module permissions require their own acceptance evidence.
- WS-016/017 are established for workspace operations here and must be fulfilled by each later resource module. WS-020 is a design constraint; WS-023 depends on PRD-03. WS-021 and team collaboration are deferred; WS-024's individual-only scope applies now, with shared conversations and workflow templates deferred.

## Active slice

[S03](slices/S03-workspace-switching.md) merged in [PR #37](https://github.com/Aum-06/MindFLow/pull/37). The next dependency-ready module is [Knowledge Hub](../03-knowledge-hub/PRD.md), which requires planning before implementation.
