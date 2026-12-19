# PRD-01 — Auth & User Management — Implementation Slices

**Module:** PRD-01 ([`../PRD-01-AUTH-AND-USER-MANAGEMENT.md`](../PRD-01-AUTH-AND-USER-MANAGEMENT.md))
**Prefix:** `AUTH`
**Created:** 2026-12-09 (module grilling session)

This folder holds the **ordered vertical slices** for implementing PRD-01. Each slice is one cohesive
branch (`feature/<name>`) and one pass through the feature lifecycle (`WORKFLOW.md` §4).

> **Convention:** slice specs live in `docs/prds/prd-NN-slices/` beside the PRD — one `README.md` index
> plus one `Sn-<slug>.md` per slice. They are **engineering specs** (paths, schemas, endpoints, tech),
> governed by `docs/architecture/` and `context/coding-standards.md`, **not** by the PRD-authoring rules.
> See `WORKFLOW.md` §5.3.

## How to use these files

- Each file is a **ready-to-load spec**. To start a slice, copy its content into
  `context/current-feature.md` (or `/feature load <slice>`) and work the lifecycle:
  branch → implement → verify → close out.
- **Just-in-time:** S1 and S2 are fully specced; **S3–S7 are stubs** kept short on purpose. Flesh each one
  out when it becomes next (earlier slices will change the details — `WORKFLOW.md` §5.3). Don't build from
  a stub without expanding it first.
- Do **not** implement every slice in one branch. One slice = one branch = one reviewable diff.
- Slices are ordered by dependency. Later slices assume earlier ones are merged.

## Slice order

| # | File | Title | Requirements | Depends on | Spec |
|---|---|---|---|---|---|
| S1 | [`S1-database-bootstrap.md`](./S1-database-bootstrap.md) | Prisma data-layer bootstrap | (foundation for AUTH-002/016/017) | — | **Full** |
| S2 | [`S2-register-login-sessions.md`](./S2-register-login-sessions.md) | Register · login · logout · sessions | AUTH-001/004/005/006/007/018/019/020/022 | S1 | **Full** |
| S3 | [`S3-email-verification.md`](./S3-email-verification.md) | Email verification machinery | AUTH-003/025 | S2 | Stub |
| S4 | [`S4-password-reset-and-change.md`](./S4-password-reset-and-change.md) | Password reset & password change | AUTH-021/027 | S3 (email infra) | Stub |
| S5 | [`S5-oauth-signin.md`](./S5-oauth-signin.md) | OAuth sign-in (Google + GitHub) | AUTH-023/024 | S2 (S3 for linking) | Stub |
| S6 | [`S6-profile-settings-deletion.md`](./S6-profile-settings-deletion.md) | Profile · settings · deletion request | AUTH-008/009/010/012/013/014/026 | S2 | Stub |
| S7 | [`S7-onboarding-handoff.md`](./S7-onboarding-handoff.md) | Onboarding handoff (auth-side) | AUTH-015 (partial) | S2–S6; **completes with PRD-02** | Stub |

## Out of scope for the first release

Deferred and **not** covered by any slice (see PRD-01 §19): profile image (AUTH-011), email change,
device/session-management UI, MFA, passkeys, magic-link sign-in, provider unlinking.

## Governing documents (read before building)

- [`../PRD-01-AUTH-AND-USER-MANAGEMENT.md`](../PRD-01-AUTH-AND-USER-MANAGEMENT.md) — the product contract.
- [`../../architecture/adr/ADR-010-application-owned-authentication.md`](../../architecture/adr/ADR-010-application-owned-authentication.md) — auth is app-owned.
- [`../../architecture/adr/ADR-019-session-and-token-strategy.md`](../../architecture/adr/ADR-019-session-and-token-strategy.md) — access/refresh model.
- [`../../architecture/ENGINEERING_STANDARDS.md`](../../architecture/ENGINEERING_STANDARDS.md) — enforceable patterns.
- [`../../../WORKFLOW.md`](../../../WORKFLOW.md) §7 (gate), §9 (migrations), §10 (jobs), §12 (env).
- [`../../../context/coding-standards.md`](../../../context/coding-standards.md).

## Cross-cutting rules for every slice

- **TypeScript strict; no `any`.** Validate every boundary (body/query/params/env/provider responses)
  with Zod.
- **Routes → controllers → services → repositories.** No business logic in route handlers.
- **The server is the authorization boundary.** Every protected operation verifies identity server-side;
  a resource id is never proof of authorization.
- **Errors** are `AppError` with an `ErrorCode`; new codes are added to
  `apps/api/src/shared/errors.ts` and mapped there. 5xx never leak internals.
- **Logging** via `@mindflow/observability`; never log passwords, tokens, cookies, or API keys
  (redaction is already configured).
- **Health/readiness** extended when a dependency (DB) is added.
- **`.env.example`** updated for every new variable; secrets stay out of Git.
- **Verification gate:** `pnpm lint && pnpm format:check && pnpm typecheck && pnpm test && pnpm build`,
  plus `pnpm --filter database prisma:validate && ... migrate status` when the schema changes.
- **Live check** where UI is involved: round-trip in the browser, zero console errors.

## Conventions used inside the slice files

- File paths are exact and relative to the repo root.
- "Bootstrap" = added in this slice; "existing" = already in the repo.
- Acceptance criteria are written to be testable as-is.

## Recommended build order (2026-12-19)

Core-first, so every milestone is demoable before the peripheral flows land. Slice **IDs stay stable**
(this section fixes only the order in which they are built; no renumbering).

1. **S1** — data layer (Prisma schema, first migration, client, `/ready` DB check).
2. **S2** — register · login · logout · sessions (rotation + reuse detection).
3. **S6** — profile · settings · deletion request (Suspended modeled only).
4. **S7** — frontend auth flow + onboarding handoff.
5. **S3** — email verification machinery; **S4** — password reset & change.
6. **S5** — OAuth sign-in (Google + GitHub).

The auth **UI is prototyped and reviewed before implementation** (small surfaces with S2/S6; the full flow
with S7). Development and production use **Neon branches** (dev branch locally; a separate production
branch).
