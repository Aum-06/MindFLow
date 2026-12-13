# S2 — Register · Login · Logout · Sessions

**PRD:** PRD-01 — Auth & User Management
**Requirements:** AUTH-001 (email+password part), AUTH-004, AUTH-005, AUTH-006, AUTH-007, AUTH-018,
AUTH-019, AUTH-020, AUTH-022
**Depends on:** S1 (data layer)
**Branch:** `feature/auth-s2-register-login-sessions`
**Status:** Not started

---

## 1. Overview

The core credential flow: a user registers with email + password, logs in, receives a session, uses
protected endpoints, renews the session via a rotated refresh credential, and logs out. This implements
the hybrid session model from `ADR-019`.

This is the slice that makes the product "an authenticated user" — the M1 milestone (`../../product/PRODUCT.md` §6).

## 2. Module shape (mirror existing API patterns)

```
apps/api/src/
  modules/auth/
    auth.routes.ts          # endpoints + middleware + per-route rate limits
    auth.controller.ts      # parse context, call service, translate to HTTP
    auth.service.ts         # business logic (register/login/logout/refresh)
    auth.schemas.ts         # Zod request/response schemas
    session.service.ts      # session issue/rotate/revoke (ADR-019)
    password.ts             # argon2id hashing helpers
    token.service.ts        # access-token sign/verify (jose)
    auth.repository.ts      # user + session persistence (no logic)
    oauth/                  # (added in S5)
  middleware/
    authenticate.ts         # attaches req.auth from the access token (new)
```

Register the router in `app.ts` after the health router and before the 404 handler.

## 3. Configuration (`apps/api/src/config/env.ts`)

Add and validate with Zod; **required, no silent defaults**:

- `AUTH_JWT_SECRET` — string, min length (e.g. 32 chars). Never logged.
- `AUTH_ACCESS_TOKEN_TTL` — seconds; default `900` (15 min) is acceptable as an explicit default.
- `AUTH_REFRESH_TOKEN_TTL` — seconds; default `2592000` (30 days).
- `AUTH_REQUIRE_EMAIL_VERIFICATION` — boolean-ish (`"true"`/`"false"` → boolean); default `false`.
  Consumed here as a gate on login; the machinery that *sends* verification is S3.
- `AUTH_COOKIE_NAME` — default `mindflow_refresh`.

Also add a `booleanFromString` helper to `@mindflow/validation` (or inline) so env booleans are parsed
consistently. Update `.env.example` (already contains the first three; add the cookie name).

## 4. Endpoints

All under `/api/auth`. JSON in/out. Consistent error shape (already enforced by `errorHandler`).

| Method | Path | Auth | Rate limit | Purpose |
|---|---|---|---|---|
| POST | `/api/auth/register` | public | strict | Create account (AUTH-001/004) |
| POST | `/api/auth/login` | public | strict | Authenticate (AUTH-005) |
| POST | `/api/auth/logout` | session cookie | normal | End current session (AUTH-007) |
| POST | `/api/auth/refresh` | session cookie | normal | Rotate refresh, issue new access (AUTH-022) |
| GET | `/api/auth/me` | access token | normal | Current user (supports AUTH-008; minimal profile) |

### 4.1 Request/response contracts (Zod)

**Register request**
```ts
{ email: z.string().email().transform(v => v.trim().toLowerCase()),
  password: z.string().min(12).max(200),
  displayName: z.string().trim().min(1).max(100).optional() }
```
Password policy (minimum length 12) is a **documented engineering default**; keep it in one shared
constant so it can change in one place. (Record the exact rule in the spec notes when building.)

**Register response** — `201`:
```ts
{ user: { id, email, displayName, status } }
```
plus the refresh cookie set (see §5) and the access token in the body:
```ts
{ user: {...}, accessToken: "<jwt>" }
```

**Login request:** `{ email, password }` (same normalization). **Response:** same shape as register.

**`/me` response:** `{ user: { id, email, displayName, status, emailVerified: boolean } }`.

**Errors** (extend `ErrorCode` in `apps/api/src/shared/errors.ts` where new):
- Duplicate email on register → `409 CONFLICT` (message: "An account with this email already exists").
  **Enumeration note:** this endpoint does reveal existence; that is the accepted, documented trade-off
  for registration clarity. Keep the message generic and uniform.
- Invalid credentials on login → `401 UNAUTHORIZED` with a **generic** message ("Invalid email or
  password"). Perform a dummy password verify when the user is unknown to equalize timing
  (enumeration posture — PRD-01 §8/§12).
- Unverified account (when the gate is on) and password **correct** → `403 FORBIDDEN` with a **distinct**
  code `EMAIL_NOT_VERIFIED` and message inviting verification. This is the one place login reveals state,
  and only after a correct password. (Fully wired in S3; in S2, if the gate is on and the user is
  unverified, return this code — S3 adds the resend endpoint it points to.)
- Missing/invalid access token → `401 UNAUTHORIZED`.
- Rate limited → `429 RATE_LIMITED` (existing code).

## 5. Session model (ADR-019)

**Access token (JWT, `jose`, HS256)**
- Claims: `sub` = userId, `sid` = session id, `iat`, `exp` (`AUTH_ACCESS_TOKEN_TTL`), `iss`/`aud`
  constants. Sign with `new TextEncoder().encode(AUTH_JWT_SECRET)`.
- Returned in the **response body**; the SPA holds it **in memory only**.

**Refresh token (opaque, rotating)**
- Generate a high-entropy random string (≥ 256 bits, `crypto.randomBytes`).
- Store only its **hash** (`refreshTokenHash`). Hash choice for an opaque token: a fast keyed hash
  (HMAC-SHA-256 with a server secret) is appropriate — it is high-entropy, so a slow KDF is unnecessary.
- Set as an **HttpOnly cookie** scoped to `/api/auth`: `HttpOnly; Secure` (in production);
  `SameSite=Lax`; `Path=/api/auth`; `Max-Age = AUTH_REFRESH_TOKEN_TTL`.

**Rotation + reuse detection (AUTH-022)** — implement in `session.service.ts`.

> **Concurrency grace window (required).** Naive rotation breaks real users: two tabs (or a retried
> fetch) can both present the *same* pre-rotation token within a few hundred ms, and the second would be
> misread as theft — logging the user out of everything. To avoid this, a rotated token remains usable for
> a short **grace window** (`REFRESH_ROTATION_GRACE_MS`, default **15 000 ms**) after rotation. Reuse after
> the grace window is treated as real theft. This is a deliberate, documented relaxation of strict
> single-use rotation (see ADR-019).

On `/refresh`, look up the session by the hash of the presented token, then:

1. **Unknown / expired / revoked** → `401`, no session leak.
2. **Matches the current `refreshTokenHash`** → normal rotation:
   - `previousTokenHash = refreshTokenHash`; `previousTokenReplacedAt = now()`
   - `refreshTokenHash = hash(newToken)`; `lastUsedAt = now()`; save.
   - set the new refresh cookie; return a new access token (`200`).
3. **Matches `previousTokenHash`, AND `now() - previousTokenReplacedAt ≤ REFRESH_ROTATION_GRACE_MS`** →
   benign concurrent refresh: rotate again exactly as in step 2 (issue a fresh token pair) but **do not**
   revoke the family. (Both tabs end up with valid sessions.)
4. **Matches `previousTokenHash`, AND `now() - previousTokenReplacedAt > REFRESH_ROTATION_GRACE_MS`** →
   **reuse detected (theft)**: revoke the whole family (`revokedAt = now()`), clear the cookie, `401`.
5. Any other hash → `401`.

> Keep `REFRESH_ROTATION_GRACE_MS` a named constant and record it (with a one-line rationale) in the
> History entry when S2 ships. 15 s is longer than any realistic concurrent-refresh gap and far shorter
> than a real theft-then-reuse interval.

**Logout (AUTH-007):** revoke the **current** session (`revokedAt = now`) and clear the cookie. Do not
revoke other sessions (that is reset/change, S4).

## 6. Password hashing (`password.ts`)

- **argon2id** via `node-argon2`. Use explicit options (documented baseline): `type: argon2id`,
  `memoryCost: 65536` (64 MiB), `timeCost: 3`, `parallelism: 4`, a per-hash random salt, and a PHC
  version.
- `hashPassword(plain): Promise<string>` and `verifyPassword(hash, plain): Promise<boolean>`.
- On login, also call `argon2.needsRehash(hash)`; if parameters have drifted, re-hash and persist on
  successful login (transparent upgrade path).
- **Never** log the plaintext or the hash.

## 7. Authentication middleware (`middleware/authenticate.ts`)

- Read `Authorization: Bearer <accessToken>`; verify with `jose.jwtVerify` (secret + `iss`/`aud`).
- On success, attach `req.auth = { userId, sessionId }`. Extend `apps/api/src/types/express.d.ts`.
- Optionally verify the session is not revoked for sensitive routes (add `requireActiveSession` variant).
- **Server-side authorization only** (AUTH-019): identity comes from the verified token, never from a
  client-supplied id.

## 8. Rate limiting

Add per-route limiters using `express-rate-limit` (existing dependency), stricter than the baseline:
- `register` and `login`: e.g. `windowMs: 10 * 60_000`, `limit: 10`, keyed by IP **and** submitted email
  where feasible. Return the same `RATE_LIMITED` shape.
- Keep limits in named constants. In-memory now; Redis-backed when multiple instances exist
  (documented follow-up).

## 9. Analytics events (PRD-01 §16)

Emit (via a thin logger call for now; PostHog wiring is later): `user_signed_up`, `user_logged_in`.
Never include credentials or tokens.

## 10. Out of scope

- Email verification sending/confirming (S3) — but the **gate check** on login is implemented here.
- Password reset / change (S4).
- OAuth (S5).
- Profile edit, deletion (S6).
- Device/session-management UI.

## 11. Tests (Vitest + Supertest)

Colocate `*.test.ts`. Required coverage:
- Register: success; duplicate email → 409; weak password → 422; invalid email → 422.
- Login: success; wrong password → 401 generic; unknown email → 401 generic **and** same code path
  (dummy verify); unverified + gate on → 403 `EMAIL_NOT_VERIFIED` **only after correct password**.
- Sessions: refresh rotates and returns a new access token; logout revokes the current session so `/me`
  with its access token still works until expiry but refresh fails.
- **Reuse detection + grace window (both sides):**
  - presenting a rotated token **within** `REFRESH_ROTATION_GRACE_MS` succeeds and keeps the family alive
    (simulates two tabs / a retried fetch) — both sessions stay valid;
  - presenting a rotated token **after** the grace window revokes the family and returns `401`.
  Use a fake clock so both cases are deterministic.
- Middleware: missing/invalid/expired access token → 401; valid token → user resolved server-side.
- Token hardening: a token with a wrong `iss`/`aud`, or an `alg` other than `HS256`, is rejected.
- Enumeration/timing: unknown-email and wrong-password login responses are indistinguishable in shape.
- Unit: `password.ts` hash/verify; `token.service.ts` sign/verify round-trip; a hashing smoke test that
  fails loudly if the native `node-argon2` module cannot load in CI.

Use a test database or transaction rollback strategy; do not point tests at a shared environment
(`WORKFLOW.md` §12). Keep tests deterministic (fake clocks for TTL where needed).

## 12. Acceptance criteria

- [ ] A new user can register and immediately log in (gate off) and reach an authenticated state.
- [ ] Login returns a short-lived access token and sets an HttpOnly refresh cookie.
- [ ] `/refresh` rotates the refresh credential; a rotated credential reused **within the grace window**
  succeeds (no false logout), and reused **after the grace window** revokes the session and returns 401.
- [ ] Logout invalidates the current session; other sessions are unaffected.
- [ ] Protected endpoints reject requests without a valid access token (`401`); tokens with wrong
  `iss`/`aud` or a non-`HS256` `alg` are rejected.
- [ ] Login responses do not reveal whether an account exists, except the post-correct-password
  `EMAIL_NOT_VERIFIED` case.
- [ ] Passwords are stored as argon2id hashes; no plaintext or hash is ever logged.
- [ ] `register`/`login` are rate-limited per-endpoint.
- [ ] `pnpm lint && pnpm format:check && pnpm typecheck && pnpm test && pnpm build` pass; API coverage
  thresholds met.

## 13. Notes / open engineering defaults

- Password minimum length (12) and token TTLs are **documented defaults**, not product decisions — keep
  them as named constants and note them in the History entry.
- Cookie is `Secure` only outside development; ensure local dev uses the Vite proxy (S7 wires the web
  side) so the cookie is first-party.
- **Same-site deployment constraint (must be honored).** The `SameSite=Lax` refresh cookie requires the
  web app and the API to share a **registrable domain** in production (e.g. `app.example.com` +
  `api.example.com`, or one host serving both). If they are deployed to unrelated domains (e.g.
  `*.vercel.app` + `*.up.railway.app`), the browser will not send the cookie cross-site and refresh will
  silently fail in production while working fine locally. Decide the production domain topology **before
  this slice ships**, and put the API behind the web app's domain (a path or subdomain). If unrelated
  domains are unavoidable, switch to `SameSite=None; Secure` + credentialed CORS and add explicit CSRF
  protection — do not leave this to chance.
- **argon2 memory cost vs. load.** The 64 MiB cost is a memory amplifier: bound it with the per-endpoint
  login rate limit (§8) and consider capping concurrent hashing. If the instance is small, 19 MiB
  (`memoryCost: 19456`, the OWASP floor) is an acceptable alternative — record whichever is chosen.
- **Signing-secret rotation** invalidates all access tokens; acceptable pre-launch. Note it as an
  operational trade-off (a dual-key scheme is the upgrade path if zero-downtime rotation is ever needed).
