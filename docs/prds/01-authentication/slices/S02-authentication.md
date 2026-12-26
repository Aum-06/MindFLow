# S02 — Application-owned email/password authentication

**Status:** Merged in [PR #26](https://github.com/Aum-06/MindFLow/pull/26). The owner approved the simplified design. [Previous design](S02-authentication-previous-design.md) · [Requirements](../PRD.md) · [ADR-003](../../../architecture/adr/ADR-003-session-and-token-strategy.md).

Implement registration, sign-in, sign-out and a protected page with responsive layouts. MindFlow owns users and sessions; use established libraries for Argon2id password hashing and session management. Issue separate access and refresh JWTs in HttpOnly, SameSite=Lax cookies, Secure on HTTPS, and check PostgreSQL account and session revocation state on each protected request and refresh. Access lasts 15 minutes; refresh and session expire after 30 days. Sessions expire after 30 days and logout revokes the current session. Registration and failed sign-in must not reveal account existence. Apply basic endpoint rate limits and CSRF and Origin protection.

Exclude verification, recovery, provider sign-in, workspace access, refresh-token rotation, Redis, session limits and scheduled cleanup. Compromised-password screening is deferred for the demo; add it and review production readiness before accepting real users.

Test registration, duplicates, sign-in failures, session persistence, expiry, revocation, protected access, CSRF and origin checks, and rate limits. Run affected tests and `pnpm verify`, and exercise changed UI flows in a browser.


## Verification evidence

- `pnpm verify` passed after the password policy change. The database foundation and API suites then passed against the Neon development branch with `TEST_DATABASE_URL` set (1 and 36 tests, respectively).
- Browser registration, sign-in, reload and sign-out passed in dark mode. The same flows passed using light styles at a narrow viewport; desktop layout bounds were checked at 1280 px. Because the browser did not expose a color-scheme override, the dark CSS media rule was temporarily disabled for the light-style check and then restored.
- Independent change and security reviews identified no actionable authentication defect. The change review noted the unused password corpus, which is excluded from Git, and the database and light-theme evidence above. The security review does not establish production readiness.

## Acceptance mapping

- Registration, duplicate identities, denied sign-in, cookies, expiry, refresh and logout: `apps/api/tests/integration/auth/router.integration.test.ts`, passed against Neon development.
- Protected access and revocation: `apps/api/tests/unit/auth/session-store.test.ts` and the router tests, including invalid sessions and database failure.
- CSRF, origin and rate limiting: `apps/api/tests/http/auth/router.test.ts`.
- Session reload and responsive flows: browser checks above; automated frontend coverage currently focuses on registration.
- Latest verification: focused API tests, `pnpm verify`, and `pnpm docs:check` passed; database tests were skipped in this run, with the earlier development-database pass recorded above. Independent change and security reviews reported no new actionable authentication defect.
- Operational follow-up: rotate the development database credential exposed in tool output and update local connections; rotation may disconnect active sessions.

- PR #26 passed GitHub CI and Security on its final head; database-independent flow tests brought branch coverage above the enforced threshold.
