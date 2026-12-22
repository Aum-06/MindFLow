# S07 — Authenticated workspace handoff

**Status:** Merged in [PR #31](https://github.com/Aum-06/MindFLow/pull/31); scope and UI approved. **Intended base:** `main` at `44ba4ac` or a successor containing S02 and S06. [UI prototype](S07-onboarding-prototype.html) · [Requirements](../PRD.md) · [Delivery plan](../PLAN.md).

## Outcome and scope

After sign-in or session restoration, an authenticated user reaches a workspace handoff. For the zero-workspace state, explain that a workspace needs a name and that creation is forthcoming. Covers the auth-owned portion of AUTH-015; AUTH-017–019 remain cross-module constraints. Unauthenticated visitors are directed to sign in.

Exclude actual workspace creation, listing and switching, membership and authorization (PRD-02), invitations, Hub and document onboarding, and assistant discovery. Do not represent a simulated workspace as created or grant access to resources.

## Approach

- Replace the signed-in welcome dead end with a protected handoff route, reached after sign-in and when restoring a session. Preserve account settings and sign-out access. Follow existing refresh and server-side session validation patterns; never infer authorization from UI state.
- Isolate the workspace availability boundary so PRD-02 can later supply an authenticated, server-scoped list. Until then show an honest unavailable state rather than claiming the user has zero workspaces. Exercise the zero-workspace presentation through a test fixture or boundary contract, without exposing a fake production result.
- The zero-workspace design asks users to name their workspace but keeps creation unavailable until PRD-02 provides it. Avoid persisting the name or presenting a successful creation. Review the prototype's copy and interaction before implementation.

## Data and configuration

No schema migration, workspace records, new credentials or paid services. No workspace name is saved. The eventual workspace service must derive identity and membership on the server; authentication alone grants no workspace access.

## Acceptance and verification

- Valid sign-in and restored sessions reach the handoff; signed-out or revoked sessions are redirected to sign-in without revealing protected content. Session restoration failures show an actionable error where distinguishable from an unauthenticated session.
- The production unavailable state explains the next step without claiming a workspace was created. A fixture supplies zero workspaces and verifies the name prompt and unavailable action; no request creates a record. Settings and sign-out remain reachable.
- Test routing, session restoration, failure and zero-workspace states using the existing auth and settings test patterns. Exercise desktop and mobile layouts, keyboard navigation and visible focus in the browser. Run affected tests and `pnpm verify`.

## Review and decisions

The user approved the S07 draft scope and onboarding UI. The handoff cannot complete workspace creation until PRD-02.

## Verification and handoff

- Web tests cover restored and successful sign-in routing, session denial and renewal, service failure and retry, sign-out success and failure, theme restoration and the zero-workspace fixture. The fixture does not create data.
- `pnpm verify` passed; database-dependent integration tests were skipped. `pnpm docs:check` passed before the verification notes were added.
- Independent change and security reviews completed. A theme restoration issue was fixed and re-reviewed; neither reviewer reported remaining blocking findings.
- Browser verification used local Vite and a disposable authentication fixture: signed-out redirect, sign-in, handoff, settings, sign-out, restored session, unavailable-service error and retry recovery passed. Desktop and 380px layouts and keyboard focus were inspected. The fixture simulated server responses; it did not verify real authentication or workspace services.
- Verification rerun on `abe48a6`: focused web tests passed (16 tests), `pnpm verify` and `pnpm docs:check` passed. Database integration tests were skipped (one database test and seven API tests). Independent change and security reviews found no blocking issues.
- PR #31 merged into `main` at `65b4c01`; CI, Security and Vercel preview checks passed on head `b4e55b0`. Deployed cookie and rewrite behavior remain unverified.
