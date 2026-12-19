# S1 — Prisma Data-Layer Bootstrap

**PRD:** PRD-01 — Auth & User Management
**Requirements:** foundation only (enables AUTH-002/016/017); no user-facing requirement is closed in this slice.
**Depends on:** —
**Branch:** `feature/auth-s1-database-bootstrap`
**Status:** Not started

---

## 1. Overview

`packages/database/` is an empty placeholder (`src/.gitkeep`, `prisma/migrations/.gitkeep`). Nothing in
the system can persist a user, session, or token until the data layer exists. This slice stands up the
database package: a Prisma schema for the auth tables, the generated client, the first versioned
migration, a typed client singleton, and connection wiring so the API can talk to Postgres.

This slice ships **no HTTP endpoints** and **no auth logic**. It is the foundation every later slice
builds on.

## 2. Why this is slice 1

Every other auth slice needs durable tables and a client. Building it first keeps later slices focused on
behavior instead of infrastructure, and lets the migration be reviewed on its own (`WORKFLOW.md` §9).

## 3. Constraints and decisions honored

- Package manager: pnpm workspaces (`packages/*` already globbed in `pnpm-workspace.yaml`).
- Database: Neon PostgreSQL via **branches** (a dev branch for local development, a separate production branch); the `pgvector/pgvector:pg16` service in `docker-compose.yml` remains an offline alternative.
- ORM: Prisma with **versioned migrations** — `prisma migrate dev`, **never `prisma db push`**
  (`WORKFLOW.md` §9.1).
- Package name: `@mindflow/database` (consumed via `workspace:*`).
- No `any`; strict TS; ESM (`"type": "module"`, NodeNext resolution — match existing packages).
- pgvector-specific SQL is **not** needed in this slice (no embedding columns yet); those come with
  ingestion.

## 4. Deliverables

### 4.1 `packages/database/package.json` (new)

Mirror the shape of `packages/observability/package.json` (`private`, `type: module`, `main`/`types` to
`dist`, `exports`, `files: ["dist"]`).

- **Dependencies:** `@prisma/client` (pin a current major).
- **Dev dependencies:** `prisma`, `@types/node`, `typescript`, `vitest`.
- **Scripts** (adjust to the installed Prisma CLI version):
  - `build`: `tsc -p tsconfig.build.json`
  - `typecheck`: `tsc --noEmit`
  - `test`: `vitest run --passWithNoTests --exclude "**/dist/**"`
  - `prisma:generate`: `prisma generate`
  - `prisma:validate`: `prisma validate`
  - `prisma:migrate:dev`: `prisma migrate dev`
  - `prisma:migrate:status`: `prisma migrate status`
  - `prisma:studio`: `prisma studio`

> The repo's canonical commands in `WORKFLOW.md` §13.3 assume these script names; keep them exactly.

### 4.2 `packages/database/tsconfig.json` and `tsconfig.build.json` (new)

Copy `packages/observability/tsconfig.json` (extends `../../tsconfig.base.json`, `outDir: dist`,
`rootDir: src`, declarations) and `tsconfig.build.json` (excludes `*.test.ts`).

### 4.3 `packages/database/prisma/schema.prisma` (new)

**Generator + datasource**

```prisma
generator client {
  provider = "prisma-client-js"
}

datasource db {
  provider = "postgresql"
  url      = env("DATABASE_URL")
}
```

**Enums**

```prisma
enum UserStatus {
  registered_unverified
  active
  suspended
  deletion_requested
  deleted
}

enum OAuthProvider {
  google
  github
}
```

> `UserStatus` mirrors PRD-01 §11 exactly. `deleted` is modeled as a status (soft delete) per the Q15
> default — do not hard-delete rows in this release.

**Models** (field set is the minimum for later slices; add only what a slice needs)

```prisma
model User {
  id                    String     @id @default(uuid())
  email                 String     @unique              // store lowercased (normalized) — AUTH-002
  emailVerifiedAt       DateTime?                        // null = unverified — AUTH-003
  passwordHash          String?                          // null for OAuth-only accounts — AUTH-023
  displayName           String?
  status                UserStatus @default(registered_unverified)
  createdAt             DateTime   @default(now())
  updatedAt             DateTime   @updatedAt

  sessions              Session[]
  oauthIdentities       OAuthIdentity[]
  emailVerificationTokens EmailVerificationToken[]
  passwordResetTokens   PasswordResetToken[]

  @@map("users")
}

model Session {
  id                        String    @id @default(uuid())  // session family id (access/refresh) — ADR-019
  userId                    String
  user                      User      @relation(fields: [userId], references: [id], onDelete: Cascade)
  refreshTokenHash          String    @unique               // store a HASH, never the raw token
  previousTokenHash         String?                         // prior token, kept briefly — AUTH-022
  previousTokenReplacedAt   DateTime?                       // when previousTokenHash was rotated out
                                                            // → defines the concurrency grace window (S2 §5)
  userAgent                 String?
  ipAddress                 String?
  expiresAt                 DateTime
  revokedAt                 DateTime?
  createdAt                 DateTime  @default(now())
  lastUsedAt                DateTime?

  @@index([userId])
  @@map("sessions")
}

model OAuthIdentity {
  id             String        @id @default(uuid())
  userId         String
  user           User          @relation(fields: [userId], references: [id], onDelete: Cascade)
  provider       OAuthProvider
  providerUserId String
  createdAt      DateTime      @default(now())

  @@unique([provider, providerUserId])                   // provider identity unique — AUTH-002
  @@index([userId])
  @@map("oauth_identities")
}

model EmailVerificationToken {
  id        String   @id @default(uuid())
  userId    String
  user      User     @relation(fields: [userId], references: [id], onDelete: Cascade)
  tokenHash String   @unique
  expiresAt DateTime
  consumedAt DateTime?
  createdAt DateTime @default(now())

  @@index([userId])
  @@map("email_verification_tokens")
}

model PasswordResetToken {
  id        String   @id @default(uuid())
  userId    String
  user      User     @relation(fields: [userId], references: [id], onDelete: Cascade)
  tokenHash String   @unique
  expiresAt DateTime
  consumedAt DateTime?
  createdAt DateTime @default(now())

  @@index([userId])
  @@map("password_reset_tokens")
}
```

> **Design notes.** Refresh tokens are **hashed at rest** (`refreshTokenHash`) — never store the raw
> value. `previousTokenHash` supports rotation + reuse detection (implemented in S2). Token tables store
> hashes too. `email` uniqueness is the durable constraint AUTH-002 requires (§15 of the PRD).

### 4.4 First migration

Create and apply in development:

```bash
pnpm --filter database prisma migrate dev --name init_auth
```

- Verify it appears under `packages/database/prisma/migrations/`.
- `pnpm --filter database prisma:validate` passes.
- `pnpm --filter database prisma migrate status` reports up to date.
- **Do not** edit the generated SQL by hand unless a deliberate, reviewed reason exists.

### 4.5 Client singleton — `packages/database/src/client.ts` (new)

Export a single, reused `PrismaClient` instance. In a long-lived server, construct once and share it;
guard against hot-reload creating many clients.

```ts
import { PrismaClient } from "@prisma/client";

const globalForPrisma = globalThis as unknown as { prisma?: PrismaClient };

export const prisma: PrismaClient =
  globalForPrisma.prisma ?? new PrismaClient();

if (process.env.NODE_ENV !== "production") {
  globalForPrisma.prisma = prisma;
}
```

### 4.6 Barrel — `packages/database/src/index.ts` (new)

Re-export the client and the generated types/enums later slices need:

```ts
export { prisma } from "./client.js";
export { Prisma } from "@prisma/client";
export type { User, Session, OAuthIdentity, UserStatus, OAuthProvider } from "@prisma/client";
```

> Exporting `UserStatus`/`OAuthProvider` as **types** keeps consumers from depending on string literals.

### 4.7 API wiring — `apps/api`

- Add `"@mindflow/database": "workspace:*"` to `apps/api/package.json` dependencies.
- **`apps/api/src/config/env.ts`:** add `DATABASE_URL: z.string().url()` (required — no silent default;
  `ENGINEERING_STANDARDS.md` §2). Keep it out of logs.
- **`apps/api/src/routes/health.ts`:** extend `/ready` to check the database with a lightweight query
  (`await prisma.$queryRaw\`SELECT 1\``) inside a try/catch; on failure respond `503` with
  `{ status: "not_ready", dependencies: { database: "down" } }`. `/health` (liveness) stays dependency-free.
- Do **not** run business queries from `app.ts`; only the readiness check touches the DB here.

### 4.8 `.env.example`

`DATABASE_URL` already exists — confirm it is present and unchanged. Add a comment that the database
package reads it. No new auth variables in this slice.

## 5. Out of scope (do not build here)

- No auth endpoints, no services, no JWT/session logic (S2+).
- No embeddings/pgvector columns, no documents tables (later modules).
- No seed data (a dev seed can come with S2 if useful, but keep it optional and idempotent —
  `WORKFLOW.md` §9.3).

## 6. Tests

- **`packages/database`:** a `src/client.test.ts` that imports the barrel and asserts `prisma` is defined
  (no live DB needed). Keep it trivial; real query tests belong to slices that use the tables.
- **`apps/api`:** update `src/app.test.ts` if it asserts `/ready` shape; add a readiness test that mocks
  the DB check to return both up and down.
- Coverage thresholds (70%) apply to the API (`apps/api/vitest.config.ts`); excluding the generated
  client from coverage is acceptable — add it to the coverage `exclude` if it skews numbers.

## 7. Acceptance criteria

- [ ] `pnpm --filter database prisma:validate` passes.
- [ ] `pnpm --filter database prisma migrate dev --name init_auth` applies cleanly against local
  Postgres; `migrate status` reports up to date.
- [ ] The migration is committed under `packages/database/prisma/migrations/`.
- [ ] `packages/database` builds and `@mindflow/database` is importable from `apps/api`.
- [ ] `GET /ready` returns `200` when the DB is reachable and `503` with a `database: down` detail when it
  is not; `GET /health` remains dependency-free.
- [ ] `DATABASE_URL` is validated at startup; the API fails fast with a readable error if it is missing.
- [ ] `pnpm lint && pnpm format:check && pnpm typecheck && pnpm test && pnpm build` pass.
- [ ] No secrets committed; `.env.example` accurate.

## 8. Risks / notes

- **Prisma CLI vs client version drift** — pin both to the same major to avoid generator/runtime mismatch.
- **Neon pooler** — use the pooled connection string for the app; long interactive transactions are
  discouraged (`WORKFLOW.md` §9.3). This slice runs single-statement queries only.
- **Migration naming** — `init_auth` becomes the baseline; later slices add follow-up migrations rather
  than editing it.
