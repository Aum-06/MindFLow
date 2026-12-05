# MindFlow AI — Engineering Standards (Production-Grade Baseline)

**Document Type:** Technical Architecture / Engineering Standards
**Status:** Proposed Baseline — Requires Review
**Companion:** [`TECH_STACK_AND_ENGINEERING.md`](./TECH_STACK_AND_ENGINEERING.md), [`../../WORKFLOW.md`](../../WORKFLOW.md)

> This document defines the concrete production-grade patterns every app must follow. Principles live in
> `WORKFLOW.md`; this file is the enforceable standard. Deviations require a documented ADR.

---

## 1. Definition of "production-ready"

A module/app is production-ready only when all of the following hold:

- [ ] Configuration is validated at startup and fails fast (no silent defaults for required values).
- [ ] All external input is validated at the boundary with Zod.
- [ ] Every protected operation authorizes server-side (identity → workspace → membership → role → resource).
- [ ] Errors use the typed taxonomy and map to a consistent response shape; 5xx never leak internals.
- [ ] Structured logging with correlation ids and redaction; no secrets/content in logs.
- [ ] Health (liveness + readiness) and graceful shutdown exist.
- [ ] Security middleware baseline is applied (headers, explicit CORS, body limits, rate limits).
- [ ] Tests cover the module: unit + boundary; isolation/idempotency where applicable.
- [ ] `lint + format:check + typecheck + test + build` pass in CI.
- [ ] No secrets committed; `.env.example` updated for new variables.

---

## 2. Configuration contract

- Each app owns an `env.ts` that declares **every** variable it reads and validates it with Zod.
- Validation runs at startup via `@mindflow/validation` `parseEnv`; failure throws a readable, aggregated
  error and the process exits.
- Required-in-production values are **not** given silent defaults.
- Model ids, dimensions, and provider endpoints are configuration — never hardcoded.
- Never log parsed env values.

## 3. Error taxonomy and responses

- Errors are instances of `AppError` (`apps/api/src/shared/errors.ts`) with an `ErrorCode`.
- Services throw typed errors; controllers/middleware translate them to HTTP.
- `4xx` errors may expose a safe message; `5xx` errors return a generic message and are logged with context.
- Response shape:

```json
{ "error": { "code": "NOT_FOUND", "message": "Resource not found", "requestId": "…" } }
```

- Unmatched routes return the same shape (404 `NOT_FOUND`).
- Expected validation failures are not reported as high-severity exceptions to error monitoring.

## 4. Logging contract

- Use `@mindflow/observability` `createLogger({ service, environment })` — never `console.log` in apps.
- JSON output in deployed environments; pretty printing only in local dev.
- Every log line carries `service` and `environment`; request-scoped logs carry the correlation id.
- **Redaction is mandatory**: authorization headers, cookies, tokens, secrets, API keys are removed.
- Never log: passwords, tokens, session cookies, API keys, presigned URLs, unredacted document contents.
- Log levels: `fatal`/`error`/`warn`/`info`/`debug`/`trace`; production defaults to `info`.

## 5. Request context and correlation

- Every request gets a correlation id (`x-request-id`), echoed on the response.
- Request handling runs inside the async context (`runWithContext`) so services can read the id.
- The id is carried into queue jobs and traces (added when those layers are wired).

## 6. Security middleware baseline (API)

Applied in this order: `helmet()` → explicit CORS → `express.json({ limit })` → request context →
request logging → routes → rate limit → 404 → error handler.

- **Helmet** for security headers; `x-powered-by` disabled.
- **CORS**: explicit allow-list from `CORS_ORIGINS`; never wildcard for an authenticated API.
- **Body limit** enforced (currently `1mb`); revisit per route.
- **Rate limiting**: a baseline limiter now; stricter per-route limits for auth, uploads, AI, research,
  workflow, and invitation endpoints when they exist.

## 7. Health and lifecycle

- `GET /health` — liveness.
- `GET /ready` — readiness (extended with dependency checks as dependencies arrive).
- Graceful shutdown drains connections with a bounded timeout, then exits; `uncaughtException` and
  `unhandledRejection` are logged and trigger shutdown.

## 8. Testing standard

- **Unit/boundary**: Vitest. **API**: Vitest + Supertest. **Components**: React Testing Library.
  **E2E**: Playwright (critical journeys).
- Tests are colocated (`*.test.ts`) and excluded from production builds (`tsconfig.build.json`).
- **Coverage thresholds are enforced from the start** (`test:coverage` with thresholds); a coverage
  command must fail below the configured floor.
- Mandatory test cases where relevant: workspace isolation, boundary validation, job idempotency,
  error mapping.

## 9. CI/CD and quality gates

- CI runs on every PR and on `main`: `install --frozen-lockfile → lint → format:check → typecheck → test → build`.
- Security workflow: CodeQL + Gitleaks (secret scanning); Dependabot for dependency and action updates.
- All gates are **blocking**. Warnings are treated as failures where configured.
- Commit hooks: Husky runs `lint-staged` (pre-commit) and `commitlint` (commit-msg, Conventional Commits).
- `main` is protected; work happens on short-lived `feature/*` / `fix/*` branches.

## 10. Containerization

- API and worker have separate multi-stage Dockerfiles.
- Runtime image is non-root, production dependencies only, built artifacts copied from the build stage.
- `.dockerignore` excludes `node_modules`, build output, docs, and env files.

## 11. Frontend standard

- Top-level `ErrorBoundary`; errors reported to monitoring (added later), never shown raw to users.
- A single typed API client (`src/lib/api.ts`) with a typed `ApiError`; components never call `fetch`
  directly with ad-hoc parsing.
- Server state via TanStack Query; loading/empty/error/success states are all implemented.
- Accessibility and keyboard navigation are part of "done".

## 12. Package boundaries

- An internal package (`@mindflow/*`) is created only for real shared responsibility.
- Packages build to `dist` with declarations and are consumed via `workspace:*`.
- `pnpm build:packages` runs before app typecheck/build so a clean clone never fails on missing output.

## 13. Deviations

Any deviation from this standard must be recorded as an ADR with context, options, decision, trade-offs,
and a revisit condition. Silent deviation is not permitted.
