# ADR-003 — Session and Token Strategy

**Status:** Accepted

Use hybrid sessions.

- **Access credential:** a JWT signed symmetrically with a server-side secret. Set `exp` to 15 minutes
  after issuance and deliver it in an API-scoped `Secure`, `HttpOnly` cookie with `Max-Age=900`.
  The API enforces JWT expiry independently of the cookie. The browser sends it on matching
  requests, including after reload. Keep both credentials out of response bodies and JavaScript storage.
- **Refresh credential:** an opaque, high-entropy credential stored **hashed** in the relational
  database (Postgres via Prisma), delivered in a `Secure`, `HttpOnly` cookie scoped to the refresh
  endpoint. Rotate on each successful new renewal. Reuse of a recognized rotated credential after the 15-second
  grace period revokes the affected session family.
- **Refresh history:** Atomically record each consumed token's hash, family and rotation time when
  installing its successor. Preserve the complete history until session expiry. Evaluate each
  duplicate against its own rotation time. Scheduled cleanup removes expired history without
  removing any active family's records. Never persist raw refresh credentials.
- **Concurrent renewal:** Tabs coordinate refresh. An eligible duplicate presented within its original
  15-second grace recovers the current credential without another rotation or extending grace, including
  after later rotations, when required services, keys, lineage and rate limits permit. Missing keys or
  damaged lineage cause a temporary service failure. Expiry and revocation override grace. Two responses
  for the same generation remain usable in either order if no later rotation commits before delivery;
  an old credential presented after its own grace triggers family revocation.
- **Rotation limit:** Permit at most 32 committed new rotations per session in a rolling 15 seconds.
  Excess new rotations return a temporary retry response without consuming the credential or changing
  cookies; duplicate recovery does not count. Service and rate-limit failures do not themselves revoke
  a session or consume a credential.
- **Logout identification:** A CSRF-protected refresh-scoped logout may identify the family using its
  refresh credential even when access has expired. A validated access credential may identify the family
  when refresh is absent. Confirm revocation before reporting success; browser-only clearing is separate.
- **Inactivity:** Initialize each session's `lastActivityAt` at sign-in. Update it using server time
  for authenticated user actions, excluding automatic refresh and background polling. At 168 hours
  of inactivity, reject protected access and renewal before updating activity. A JWT issued near
  the deadline cannot extend it.
- **Absolute lifetime:** Set `expiresAt` to 30 days (720 hours) after the original sign-in.
  Neither activity nor credential rotation moves it. Enforce the earlier of the idle and absolute
  deadlines for both protected requests and renewal, even if a JWT has time remaining.
- **Concurrent sessions:** Serialize session creation per user across password and provider logins.
  In one PostgreSQL transaction, exclude expired and revoked sessions, revoke the oldest active
  session when five are active and create the new session. Order by original sign-in time with a
  stable tie-breaker. Refresh rotation neither adds a session nor changes its age.
- **Immediate revocation:** On every protected request, validate the JWT and check its user and
  session against current PostgreSQL state. Check session and account state on renewal too.
  Once revocation commits, reject affected credentials even before JWT expiry. If the check
  cannot run, deny access. Workspace authorization remains a separate check.
- **Revocation semantics:** Logout invalidates the current session family. “Sign out all other sessions”
  (AUTH-012) revokes every other session for the authenticated user. Derive both the user and the
  session to preserve from the validated request. A password reset (AUTH-021),
  suspension (AUTH-026) or deletion request (AUTH-013) revokes all sessions. After re-authentication, a successful password
  change (AUTH-027) revokes every other session and issues fresh access and refresh credentials to
  the initiating session. Reject all pre-change access and refresh credentials, even during the rotation grace window.
- **Transport/origin:** application origins are treated as a single site — in development the SPA proxies
  API calls and in production web and API share a registrable domain. Both cookies use `SameSite=Lax`.
  Apply explicit CSRF protection to state-changing browser requests including login, refresh and logout.
  Test cross-origin rejection even when cookies are present. OAuth callbacks retain their own
  forgery and replay checks (AUTH-023).
- **Store choice:** refresh/session state lives in Postgres (durable, auditable, transactional with user
  rows); Redis remains reserved for rate limiting, not session truth.
- **Password hashing:** argon2id (salted, memory-hard).
- **Token handling model:** the SPA model, not a BFF.

The concurrency window trades immediate reuse detection for reliable multi-tab renewal. Test both sides of the window.

**S02 decision:** The owner approved proceeding without independent security review for now. The review remains outstanding.
