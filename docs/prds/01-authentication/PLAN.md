# Authentication delivery plan

Planned against the PRD approved 2026-12-19 · [Requirements](PRD.md) · [Architecture](../../architecture/OVERVIEW.md)

Delivery order from the [Q21 decision log](../../planning/ASSUMPTIONS_AND_OPEN_QUESTIONS.md).
S01 → S02 → S06 → S07 for the core demo, then S03 → S04 → S05 to complete the approved authentication scope.
Prototype and review auth UI before implementing the corresponding UI flows. Backend-only S01 can proceed to slice planning.

IDs below share the AUTH prefix. Dependencies describe prerequisites, not approval. One slice per reviewable change.

| Slice | Outcome | IDs | Needs | State | PR / evidence |
| --- | --- | --- | --- | --- | --- |
| [S01](slices/S01-database.md) | Migrate an empty development PostgreSQL database and verify durable identity/session foundations and readiness. | 002, 006, 007, 013, 016, 017, 022, 026, 027 foundations | Development database | Ready for slice planning | — |
| S02 | Register with email/password, sign in, renew and sign out. Validate cookies, CSRF, revocation, expiry, refresh history, session cap and abuse controls. | 001 partial, 002, 004–007, 016, 018–020 foundations, 022 | S01, Redis for rate limiting, reviewed UI prototype for browser flows | Planned | — |
| S06 | Manage profile and preferences, sign out all other sessions, accept deletion requests, suspend/restore through an audited internal command. | 008–010, 012 partial, 013–014, 026 | S02, reviewed settings UI | Planned | — |
| S07 | Authenticated handoff to workspace selection, prompt users with no workspaces to create one. | 015 partial | S02, S06, reviewed onboarding UI | Planned | — |
| S03 | Verify email, resend links, enforce optional gate and test email through a private inbox or Resend. | 003, 025 | S02, private test inbox, Resend credentials for real delivery test | Planned | — |
| S04 | Reset and change passwords, validate single-use recovery links and session invalidation. | 012 password, 021, 027 partial | S02, S03, S06 settings UI | Planned | — |
| S05 | Google and GitHub sign-in, safe linking and first password setup after provider re-authentication. | 001 remaining, 002 provider, 005 provider, 013 provider re-auth, 023–024, 027 remaining | S02, S03, S04, S06, provider development credentials | Planned | — |

## Slice acceptance and shared foundations

| Slice | Independent evidence |
| --- | --- |
| S01 | Fresh migration, unique normalized identities and token hashes, referential integrity and multi-rotation history. Missing URL fails safely, healthy readiness returns 200, lost database returns 503, independent liveness remains healthy. |
| S02 | Positive and denied authentication tests, 15-minute access, seven-day idle and 30-day absolute expiry, five-session cap under concurrent login, atomic rotation, 15-second duplicate handling in both response orders, replay of old history, scheduled cleanup, immediate revocation and throttling. Browser login, reload, tab coordination, logout and CSRF checks. |
| S06 | Profile edits persist, other accounts cannot be edited, sign out all other sessions preserves current session, re-authenticated deletion request records timestamp and revokes all sessions, operator suspension/restore is audited and old credentials stay invalid. |
| S07 | Authenticated user reaches handoff and unauthenticated caller is redirected. Verify zero-workspace prompt using a fixture or boundary contract until PRD-02 supplies the real workspace service. |
| S03 | Verification on/off tests, valid and invalid or expired links, resend throttling, local email capture, production test-transport rejection and Resend delivery to the permitted account if configured. |
| S04 | Password policy shared with S02, successful and rejected resets, replay and expiration tests, all-session revocation after reset and current-session replacement after change. |
| S05 | Both provider sign-in paths, callback forgery/replay denial, safe verified-email linking, explicit linking for unverified accounts, no identity transfer, shared session limits, provider re-authentication for sensitive actions and first password setup. |

## Dependencies and ownership

- ADR-002 and ADR-003 are accepted. Preserve the approved architecture. Before S02 approval, specify
  atomic renewal and duplicate-response behavior compatible with hashed storage, cookie paths
  supporting logout, activity tracking, rate-limit thresholds and scheduled cleanup integration.
- S01 supplies stable user identifiers for PRD-02 membership and storage for the later auth slices.
  The PRD-02 workspace schema and authorization remain independently delivered.
- S02 owns the shared password policy (local blocklist), session and re-authentication foundations,
  rate limits and server authentication checks. S03–S05 reuse these and add route-specific limits.
- S06 provides account lifecycle audit events and the password-account deletion flow. S04 adds password
  change to settings. S05 extends sensitive-action re-authentication to linked providers.
- PRD-02 owns actual workspace creation, switching, membership and cross-workspace denial.
  PRD-03/06 own subsequent onboarding. These are cross-module acceptance cases for AUTH-015/017–019,
  so S07's handoff can be tested before PRD-02 exists.
- PRD-10 owns broader infrastructure integration contracts. S03 and S05 deliver their own email and
  consumer identity adapters. PRD-11 owns general audit access and administration. Auth slices deliver
  their security enforcement and lifecycle events as part of their own work. These capability-level
  dependencies do not require either later module to finish before auth.

## Deferred and release limitations

- AUTH-011 profile image, email change, full device management, MFA, passkeys, magic links, language and
  notification preferences are deferred.
- After the demo, add Have I Been Pwned screening with local fallback.
- General verification and reset email delivery requires a verified sending domain. The demo keeps
  verification optional and tests delivery via the approved private inbox or permitted Resend recipient.
- After the demo, complete Q15 recovery and permanent cleanup and resolve retention before accepting real users.
- Team features follow the individual demo under Q1.

## Next eligible slice

S01. Current main is `d8351e0`; the earlier database bootstrap was reverted. Use
`$plan-slice` to reconcile the existing brief with the approved PRD, schema requirements and current
base. Detailed implementation and evidence remain pending slice approval.
