# PRD-01 — Authentication and User Management

**Document Type:** Product Requirements Document
**Module:** 1 — Authentication and User Management
**Prefix:** `AUTH`
**Status:** Draft for Review
**Source of Truth:** [`../product/MINDFLOW_PRODUCT_KNOWLEDGE.md`](../product/MINDFLOW_PRODUCT_KNOWLEDGE.md) §4
**Related:** [PRD-02](./PRD-02-WORKSPACES-AND-COLLABORATION.md), [PRD-11](./PRD-11-ADMINISTRATION-SECURITY-AND-GOVERNANCE.md)

---

## 1. Overview

Authentication and User Management establishes **who a user is**. It manages user accounts, authentication
sessions, profile information, and account lifecycle. It does **not** decide what a user may access —
that is workspace authorization (PRD-02) enforced with security controls (PRD-11).

## 2. Problem statement

Users need a secure, low-friction way to create an account, authenticate, manage their profile, and reach
the workspaces they belong to — while the platform keeps identity and authorization strictly separate so
that authentication never implicitly grants access to workspace resources.

## 3. Goals

- Let users register, authenticate, and log out securely.
- Let users view and update their profile and account settings.
- Provide a guided onboarding into the first workspace and first document.
- Guarantee that authentication is decoupled from workspace authorization.

## 4. Non-goals

- Defining workspace roles or resource permissions (PRD-02).
- Implementing resource-level access policy (PRD-11).
- Enterprise SSO, SCIM, or complex compliance certification (out of scope for the initial product).

## 5. Target users and personas

All personas. Primarily the new user in the first-time journey and the individual knowledge worker. See
[`../product/USER_PERSONAS.md`](../product/USER_PERSONAS.md).

## 6. User stories

- As a new user, I can create an account so I can use MindFlow.
- As a returning user, I can log in and stay securely signed in.
- As a user, I can update my display name and preferences.
- As a user, I can request deletion of my account without destroying shared workspace data.
- As a new user, I am guided to create/join a workspace, upload a document, and discover the assistant.

## 7. Functional requirements

| ID | Requirement | Class |
|---|---|---|
| AUTH-001 | Users can register an account using the authentication method(s) selected for the initial release. | Confirmed |
| AUTH-002 | Account information is validated (format, uniqueness of identity). | Confirmed |
| AUTH-003 | Email verification is handled where the selected method requires it. | Confirmed |
| AUTH-004 | Successful registration creates the corresponding MindFlow user profile. | Confirmed |
| AUTH-005 | Users can log in and receive a secure authenticated session. | Confirmed |
| AUTH-006 | Expired or invalid sessions are handled by requiring re-authentication. | Confirmed |
| AUTH-007 | Users can log out, invalidating their session. | Confirmed |
| AUTH-008 | Users can view their profile. | Confirmed |
| AUTH-009 | Users can update their display name. | Confirmed |
| AUTH-010 | Users can update profile information and preferences. | Confirmed |
| AUTH-011 | Users can change their profile image where the method supports it. | Confirmed |
| AUTH-012 | Users can manage account settings. | Confirmed |
| AUTH-013 | Users can request account deletion. | Confirmed |
| AUTH-014 | Account deletion does not delete shared workspace information. | Confirmed |
| AUTH-015 | A new user is guided through onboarding: create/join workspace → understand Hub → upload first document → discover assistant → understand capabilities. | Confirmed |
| AUTH-016 | A user identity is unique across the platform. | Confirmed |
| AUTH-017 | A user may belong to multiple workspaces. | Confirmed |
| AUTH-018 | Authentication never, by itself, grants access to workspace resources. | Confirmed |
| AUTH-019 | All protected operations enforce authorization on the server. | Confirmed |
| AUTH-020 | Authentication is application-owned (self-managed credentials and sessions) for the initial release, superseding the managed-provider baseline. Authorization remains application-owned. | Decided (Q21) |

## 8. Business rules

- Identity is unique; duplicate identities are rejected (AUTH-016).
- One user may belong to many workspaces (AUTH-017).
- Deleting a user must **not** delete shared workspace resources (AUTH-014); workspace-owned data has its
  own lifecycle (PRD-02, PRD-03).
- Being authenticated is necessary but **not sufficient** to access a resource (AUTH-018).
- Authorization is always evaluated server-side (AUTH-019).

## 9. User journeys and workflows

**Registration → first use:** register → verify (if required) → profile created → onboarding →
create/join workspace → upload first document → open assistant.
**Login → session:** login → session established → access workspace (authorization evaluated separately).
**Account lifecycle:** request deletion → safeguards evaluated (workspace ownership transfer where
required) → account deactivated/deleted → shared data preserved.

## 10. Permissions and authorization expectations

- A user can read and modify **only their own** profile and account settings.
- A user cannot read or modify another user's profile.
- Account deletion follows lifecycle safeguards defined with PRD-02 (ownership transfer) and PRD-11 (retention).
- Authorization is evaluated on the server for every protected operation.

## 11. States and lifecycle behavior

| State | Meaning | Transitions |
|---|---|---|
| Unregistered | No account | → Registered on signup |
| Registered / unverified | Account exists, verification pending | → Active on verification |
| Active | Normal authenticated state | → Suspended/Deletion-requested |
| Deletion-requested | Awaiting lifecycle processing | → Deleted or Reverted |
| Deleted | Identity removed; shared data preserved | terminal |

Invitation acceptance (member joining via PRD-02) transitions a user into workspace membership, not into
a new identity.

## 12. Error and edge-case handling

- Invalid/expired session → redirect to authenticate; no data leak.
- Duplicate identity at signup → clear message; no partial account.
- Deletion requested while the user solely owns a workspace → require ownership transfer first (PRD-02).
- Onboarding interrupted → resumable; no broken state.
- Auth provider unavailable → user cannot authenticate; surface a clear, non-sensitive error.

## 13. Dependencies on other modules

| Depends on | Why |
|---|---|
| PRD-02 Workspaces | User needs a workspace to operate in; ownership transfer affects deletion. |
| PRD-11 Security & Governance | Server-side authorization, audit events, retention/deletion policy. |
| PRD-12 Notifications | Verification/invitation/account emails. |
| PRD-10 Integrations | External identity provider (auth) is an integration. |

## 14. Functional acceptance criteria

- A new user can register, authenticate, and reach the workspace selection screen.
- An authenticated user can update display name and preferences and see the change persisted.
- An expired session forces re-authentication without exposing prior content.
- Requesting deletion preserves shared workspace data while handling the identity safely.
- A user with two workspaces can switch between them after authenticating.
- No workspace resource is reachable by an authenticated user who is not a member of that workspace.

## 15. Non-functional requirements

- Authentication endpoints are rate-limited (exact thresholds set in engineering docs).
- Sessions are securely stored and transported; tokens are never exposed in URLs or logs.
- Identity uniqueness is enforced by a durable constraint, not only by application checks.
- Onboarding has clear loading/empty/error states and is keyboard-navigable (PRD-11 §accessibility).

## 16. Analytics and observability requirements

- Product events: `user_signed_up`, `user_logged_in`, `onboarding_step_completed`, `account_deletion_requested`.
- Do not capture credentials, tokens, or sensitive personal data in analytics or logs (PRD-11).
- Authentication failures are observable for security monitoring without logging secrets.

## 17. Security and privacy considerations

- All protected operations require authentication and server-side authorization (AUTH-019).
- Credentials and tokens remain server-side and are never logged (PRD-11).
- Account deletion respects retention and does not cascade into shared workspace data (AUTH-014).
- Audit events for account lifecycle actions (PRD-11).

## 18. MVP scope

Registration, login, logout, session handling, profile view/update, basic account settings, deletion
request, and the onboarding flow (AUTH-001…015). Authentication method selection remains open (AUTH-020).

## 19. Future enhancements

- Enterprise SSO / SCIM (out of scope initially).
- Additional authentication providers.
- Session management UI (device list, revoke sessions) where supported.

## 20. Open questions and assumptions

| ID | Question | Decision | Approval |
|---|---|---|---|
| Q21 | Which authentication method(s) for the initial release? | **Decided (2026-12-06):** application-owned auth (self-managed credentials/sessions), superseding the managed-provider baseline. Requires a new ADR. | Done |
| Q15 | Retention/deletion policy for deactivated accounts? | Open. | Required |

**Assumption:** The chosen auth method supplies session management and email verification where needed;
product still owns profile and lifecycle semantics. With application-owned auth (Q21), session management
and verification are implemented rather than provided, and are covered by the new auth ADR.
