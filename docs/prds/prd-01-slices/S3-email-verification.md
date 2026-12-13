# S3 — Email Verification Machinery

**PRD:** PRD-01 · **Requirements:** AUTH-003, AUTH-025 · **Depends on:** S2 · **Branch:** `feature/auth-s3-email-verification` · **Status:** Stub

> **Stub — expand to a full spec before building** (`WORKFLOW.md` §5.3). Decisions below are already made
> (from the 2026-12-09 grilling) and must not be re-litigated; the implementation detail is deliberately
> omitted until this slice is next.

## Goal

Build verification machinery + configurable email delivery **without locking users out when no sending
domain exists.**

## Decisions already made (keep)

- **Gate** `AUTH_REQUIRE_EMAIL_VERIFICATION` (default **false**; prod sets true once a domain exists).
- **Transport** `AUTH_EMAIL_TRANSPORT = log | resend` (dev = `log`, prod = `resend`).
- **Resend reality:** without a verified domain, `onboarding@resend.dev` delivers **only to your own**
  account email; everyone else gets 403. Hence: gate off in production pre-domain; `log` transport in
  dev/test; **`log` must refuse to run in production**.
- **Transport guard (hardened):** refuse `log` if **any** production signal is present — not only
  `NODE_ENV=production`, but also a non-local `DATABASE_URL` host, or `RESEND_API_KEY` set with a
  non-test `AUTH_EMAIL_FROM`. Additionally, require an explicit `AUTH_DEV_EMAIL_ACK=true` to *enable* the
  log transport at all (opt-in, not opt-out). Log lines use a clear `[DEV-EMAIL]` marker. This is a
  sanctioned, documented deviation from PRD-01 §15 (tokens not in logs), scoped to non-production only.
- When gate is on: verify-**before-first-login** + resend endpoint; unverified login → `EMAIL_NOT_VERIFIED`
  **only after a correct password**.
- Verification tokens: high-entropy, **hashed at rest**, single-use, expiring (default 24h); one active
  token per user; double-confirm is safe. Confirm sets `emailVerifiedAt` and flips `registered_unverified → active`.
- Transport is isolated behind one adapter (`email.service.ts`); plain string templates for now.

## Endpoints

`POST /api/auth/verify-email` (public, token in body, strict limit) ·
`POST /api/auth/resend-verification` (public, very strict, uniform response).

## Done when (expand into tests)

- Gate off → registration is immediately usable, no email needed. Gate on → verify required + resend works.
- Expired/reused tokens rejected safely. `log` transport never runs in production (multi-signal guard +
  explicit ack), and refuses to start otherwise.
- No raw token in logs (prod) or API responses. Gate: `lint + format:check + typecheck + test + build`.
- **Launch limitation (documented, not a bug):** while no sending domain exists, email **verification** is
  gated behind the (default-off) flag, but **password reset has no off-switch and therefore does not work
  for real users** until a domain is verified in Resend. Note this in the PRD/History; do not present reset
  as production-ready pre-domain.
