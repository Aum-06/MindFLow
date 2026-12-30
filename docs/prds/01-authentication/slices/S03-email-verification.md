# S03 — Email verification

**Status:** Deferred; draft scope and UI are not approved. Recheck the intended base when resuming; prepared against `main` at `5e7bd5a`. [UI prototype](S03-verification-prototype.html) · [Requirements](../PRD.md) · [Delivery plan](../PLAN.md).

## Outcome and scope

Cover AUTH-003 and AUTH-025: password-account email verification, resend, an optional sign-in gate, and a shared email service with a private local inbox and Resend. With the gate off (the demo default), registration and sign-in remain usable even if delivery fails; ownership stays unverified until a link is consumed. With the gate on, a correct password for an unverified active account yields an actionable verification outcome without a session. General delivery and mandatory production verification depend on a verified sending domain.

Exclude password reset/change (S04), OAuth/linking (S05), email change, workspace features and a general notification system. The email interface should accommodate S04 without implementing reset now.

## Approach

- Extend registration, sign-in and profile flows. Registration preserves generic responses for duplicate identities; a verification message may be sent for an eligible new account. A resend request uses a generic response regardless of account existence or eligibility, with IP and normalized-account throttles. Only disclose the unverified sign-in outcome after correct password validation and account-status checks. Preserve existing lifecycle and session protections.
- Use the existing `EmailVerificationToken` foundation with unpredictable, expiring, single-use tokens stored only as hashes. Atomically consume an eligible token and update `emailVerifiedAt`; reject expired, invalid, reused or ineligible-account links without changing state. Define and test concurrent consumption and resend behavior; allow previously issued unexpired links until one succeeds, then invalidate remaining links. Do not log tokens or expose them in public API responses.
- Use a browser confirmation action to consume a link, rather than changing state on the initial GET. Keep the token out of logs, referrers and persistent browser storage; remove it from the address bar after capture. Provide success and invalid/expired states and a generic resend route. Apply existing origin and mutation protections.
- Introduce a shared mail interface with private local SMTP inbox and Resend adapters. Define bounded delivery failure handling without exposing account existence; avoid claiming delivery succeeded when it cannot be known. Gate-off registration must not depend on successful delivery. Avoid logging message bodies, links, secrets or recipient data unnecessarily.
- Review the linked prototype before implementation. It illustrates sign-in gating, confirmation, link outcomes and signed-in settings; it is static and does not send email or verify an account.

## Data and configuration

The existing user has `emailVerifiedAt` and the token table already stores hashes, expiry and consumption; assess migration needs during implementation rather than assuming a new table. Add validated, documented settings for `AUTH_REQUIRE_EMAIL_VERIFICATION` (default false), public application URL, transport, sender and transport-specific credentials. Fail startup for unsafe production test transports and invalid required configuration; do not put credentials in Git or logs. Resend without a verified sending domain is restricted to the permitted account address; real-delivery verification requires development credentials and permission for that recipient.

## Acceptance and verification

- Gate off: new and existing unverified password users can sign in, including when delivery fails, and remain unverified until confirmation. Gate on: correct credentials for an active unverified user produce a resend option and no session; wrong credentials and nonexistent users remain indistinguishable. Verified users can sign in. Suspended/deletion-requested accounts remain blocked.
- A valid confirmation updates the correct account once. Expired, malformed, reused and concurrent attempts cannot verify a different account or produce duplicate effects. Repeated confirmation has an understandable outcome. Resend is throttled by IP and normalized identifier; responses do not disclose account existence. Origin checks apply to mutations.
- Private inbox captures a usable link without leaking it into logs or API responses; production refuses the local test transport. Test Resend to the permitted address if configured, and report explicitly if unavailable. Cover delivery failure and configuration validation.
- Extend existing API flow, route, integration and configuration tests, database tests as needed, and web auth/settings tests. Exercise confirmation, resend, gate on/off and errors in desktop and mobile browsers, including keyboard focus. Run affected tests then `pnpm verify`; report skips and any unavailable real-delivery test.

## Review and decisions

The UI and this scope require user approval. The prototype proposes a confirmation button to avoid email scanners consuming links; token lifetime and throttle values are implementation defaults to document and test. Availability of a private test inbox and permitted Resend recipient affects delivery evidence, not scope approval.
