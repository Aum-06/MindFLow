# Current Feature

**Status:** Not Started

## Goals

_No active feature. PRD-01 slice S1 shipped (see History). Next: S2 — register · login · logout ·
sessions._

## Notes

_When a feature is selected, load its spec here and reference the relevant PRD requirement IDs._

---

## History

> Append-only. Never rewrite previous entries. Newest entries at the end.

### 2026-12-05 — Product documentation system established

- **Branch/merge:** N/A (documentation only; repository is not yet under Git).
- **What shipped:** Established the full MindFlow AI product documentation system from the product
  knowledge source of truth.
  - **Foundation:** `docs/product/MINDFLOW_PRODUCT_KNOWLEDGE.md`, `docs/architecture/TECH_STACK_AND_ENGINEERING.md`,
    `AGENTS.md`, rewritten `WORKFLOW.md`, `context/coding-standards.md`, `context/ai-interaction.md`,
    `context/current-feature.md`.
  - **Product docs:** `PROJECT_OVERVIEW`, `PRODUCT_VISION`, `PRODUCT_SCOPE`, `PRODUCT_ROADMAP`,
    `FEATURE_CATALOG`, `USER_PERSONAS`, `USER_JOURNEYS`.
  - **PRDs:** `docs/prds/README.md` + PRD-01 … PRD-12 (20-section standard, stable IDs).
  - **Planning:** `REQUIREMENTS_TRACEABILITY`, `PRODUCT_DEPENDENCIES`, `ASSUMPTIONS_AND_OPEN_QUESTIONS`,
    `PRODUCT_RISKS`, `PRODUCT_DELIVERY_ROADMAP`.
  - **Architecture:** `docs/architecture/README.md` + ADR template + ADR index.
- **Verification:** Documentation only — no code, tests, or builds applicable. Consistency checks run:
  all 12 modules represented; all PRDs carry sections 1–20; requirement ID ranges unique per prefix;
  role/workspace/lifecycle terminology consistent across PRDs.
- **Deviations:** Technical stack doc placed in `docs/architecture/` (not `docs/product/`) to keep PRDs
  technology-agnostic, per source §24.2.
- **Known limitations:** All 20 product decisions (Q1–Q20) remain open by design; implementation has not
  begun; the repository is not yet under version control.

### 2026-12-05 — Monorepo skeleton + production-grade baseline

- **Branch/merge:** `main` @ `7a47180` (initial commit).
- **What shipped:** pnpm monorepo skeleton and a production-grade engineering baseline.
  - **Apps:** `@mindflow/web` (React 19 + Vite 8 + Tailwind v4 + React Router 8 + TanStack Query,
    error boundary, typed API client), `@mindflow/api` (Express 5 with Helmet, explicit CORS, rate
    limiting, request context, structured logging, readiness endpoint, graceful shutdown, typed error
    taxonomy), `@mindflow/worker` (BullMQ skeleton, structured logging, graceful shutdown).
  - **Packages:** `@mindflow/observability` (Pino logger + redaction + request context), `@mindflow/validation`
    (env parsing contract). Placeholders for database/shared/ai/config.
  - **Tooling:** ESLint, Prettier, strict TS, pnpm workspaces, Docker Compose (Postgres+pgvector, Redis),
    `.env.example`.
  - **Production gates (strict):** GitHub Actions CI (lint → format → typecheck → test → coverage → build),
    security workflow (CodeQL + Gitleaks), Dependabot, Husky + lint-staged + commitlint, multi-stage
    non-root Dockerfiles for api/worker, root README.
  - **Docs:** `docs/architecture/ENGINEERING_STANDARDS.md`; ADR-001 (modular monolith), ADR-002
    (error/logging contract), ADR-003 (strict gates from the start).
- **Verification:** `lint • format:check • typecheck • test (19 passed) • coverage (100% lines, 84%
  branches, thresholds met) • build` all pass. Live smoke test in `NODE_ENV=production`: `/health`,
  `/ready`, consistent 404 shape, security headers present, structured JSON logs with correlation id.
- **Deviations:** Internal packages are consumed via `workspace:*`; `pnpm build:packages` runs before
  app typecheck/build so a clean clone does not fail on missing package output.
- **Known limitations:** No data layer, auth, queue wiring, or observability exporters yet; coverage
  thresholds currently enforced on the API only; remote not configured (push pending).

### 2026-12-09 — PRD-01 module grilling + implementation slice specs

- **Branch/merge:** Documentation only (no branch, no commit; not yet approved).
- **What shipped:** Ran the `module-grilling` session over PRD-01 (Authentication & User Management) and
  captured its output.
  - **Decisions applied to docs:** ADR-010 promoted to **Accepted** and amended to bring consumer OAuth
    (Google, GitHub) into scope; new **ADR-019 — Session and Token Strategy** (short-lived stateless
    access credential + rotating, reuse-detected refresh credential). PRD-01 updated: §4/§19 (OAuth in
    scope), §7 re-tagged and extended with **AUTH-021…027** (password reset, session rotation/revocation,
    OAuth sign-in, link-by-verified-email, configurable email delivery, Suspended state, password change),
    plus §8/§9/§11/§12/§13/§14/§15/§16/§17/§18/§20. Decision register: Q21 amendment, Q15 documented
    default. Traceability, `TECH_STACK_AND_ENGINEERING` §6.1, `WORKFLOW` stack/auth lines, `.env.example`
    (Clerk → auth-owned vars), and `PRD-10` note updated.
  - **Slice specs created:** `docs/prds/prd-01-slices/` — `README.md` index + `S1`…`S7` engineering specs.
    S1/S2 full; S3–S7 stubs (see the next entry, which adopts just-in-time slicing).
  - **Convention documented:** `WORKFLOW.md` §5.3 (module implementation slices); `AGENTS.md` docs map;
    `docs/prds/README.md`; `module-grilling` skill now writes slice files.
- **Verification:** Documentation only — no code, tests, or builds applicable; the code gate was not run
  (nothing to build). Consistency checks: PRD-01 §7 IDs unique and contiguous (AUTH-001…027); ADR index in
  sync; slice files cross-referenced from PRD-01 and the PRDs index.
- **Deviations:** Full verification of the auth implementation is pending — this entry records
  specification work, not shipped behavior.
- **Known limitations:** AUTH-015 (onboarding) is only partially covered (S7 owns the auth-side handoff;
  the workspace/upload steps complete with PRD-02/03/06). No auth code exists yet. Q15 remains open
  platform-wide (only the account-deletion default is set). No branch/commit yet.

### 2026-12-09 — Documentation consolidation (trim process; keep engineering rules)

- **Branch/merge:** Documentation only (no branch, no commit).
- **What shipped:** Reduced documentation volume so it stops outpacing code, without losing content.
  - **Product docs 7 → 1:** new `docs/product/PRODUCT.md` (overview, vision, scope, personas, journeys,
    roadmap, feature catalog). Originals moved (not deleted) to `docs/_archive/product/`.
  - **Planning:** archived `REQUIREMENTS_TRACEABILITY.md` (all `TBD`) and `PRODUCT_DELIVERY_ROADMAP.md`
    (content folded into `PRODUCT.md` §6) to `docs/_archive/planning/`. Kept `PRODUCT_DEPENDENCIES.md`
    and `PRODUCT_RISKS.md` (substantive, drive sequencing).
  - **Just-in-time slicing:** `WORKFLOW.md` §5.3 now says spec at most one slice ahead; S3–S7 converted to
    stubs; S1/S2 remain full.
  - **Approval gates trimmed:** `WORKFLOW.md` §8.4 + `AGENTS.md` §5.1 — approval now required only for
    push, merge, branch deletion, and production/shared/paid actions; commits on your own branch, and
    self-authored doc edits, no longer require pre-approval.
  - **Archive convention:** `docs/_archive/README.md` records what was archived, why, and the replacement.
  - **Link fixes:** PRDs' persona links → `PRODUCT.md` §4; docs maps in `WORKFLOW.md`/`AGENTS.md`/source
    doc updated; `module-grilling`, `prd-authoring`, `cleanup` skills/commands updated.
- **Verification:** Documentation only; code gate not applicable. Consistency: no active references to
  archived paths remain (only the archive itself and the source doc's history note mention the old names).
- **Deviations:** `MINDFLOW_PRODUCT_KNOWLEDGE.md` (primary source of truth) was left intact except its
  "expected documentation outputs" list; no product intent changed.
- **Known limitations:** None functional — this is a documentation restructure. Original docs recoverable
  from `docs/_archive/`.

### 2026-12-13 — PRD-01 spec debt review (four corrections)

- **Branch:** `fix/prd01-spec-hardening` (documentation only; no code).
- **What shipped:** A cross-slice review of PRD-01 surfaced four issues that are cheap to fix now and
  expensive in production; all four are corrected in the specs.
  1. **Concurrent-refresh false logout** (S2 / S1 / ADR-019): rotation + strict reuse detection would log a
     user out of everything when two tabs refreshed within the same instant. Added a
     `REFRESH_ROTATION_GRACE_MS` (~15 s) window; a rotated token reused inside it is accepted, outside it
     revokes the family. Added `previousTokenReplacedAt` to the S1 `Session` model; tests for both sides.
  2. **OAuth auto-link takeover** (S5 / PRD-01 §8, AUTH-024): the prior rule auto-linked when "verification
     is globally disabled" — which is the default, making pre-registration takeover exploitable. Now links
     only when the account proves inbox control (verified email **or** OAuth-only); never auto-links an
     unverified password account, regardless of the gate. Added a four-case linking test matrix.
  3. **Same-site production constraint** (S2): the `SameSite=Lax` refresh cookie requires web + API on one
     registrable domain; recorded as a build-time requirement with the `SameSite=None` fallback named.
  4. **Password reset unusable pre-domain** (S3 / PRD-01 §18, §15): reset has no off-switch; documented as a
     launch limitation pending a verified sending domain.
  - Also hardened: the dev-email transport guard (multi-signal + explicit ack), argon2 cost vs. load
    guidance, token `alg`/`iss`/`aud` pinning test, and AUTH-015 marked "spans modules" in the PRD.
- **Verification:** Documentation only; code gate not applicable. Agreed changes recorded in PRD-01 §20 and
  the decision log (Part C). `prettier --check` run on touched files.
- **Deviations:** None to product intent; these tighten existing decisions.
- **Known limitations:** PRD-01 remains unimplemented; the four fixes are in specs, not code.

### 2026-12-19 — Process simplification + AI-harness re-layering (documentation & tooling)

- **Branch:** local work on `main` (docs + tooling only; no product code, no branch yet).
- **What shipped:** A cross-cutting simplification of the AI-assisted development setup, a ChatGPT/Codex
  playbook mirror, and two automation scripts.
  - **Context re-layering.** `AGENTS.md` rewritten as a small entry point + authority map (one canonical
    home per rule, restated nowhere else). `context/ai-interaction.md` trimmed to the collaboration
    posture and a "when to ask vs. proceed" table (the module-grilling Defaulted/Deferred/Blocking
    posture, promoted to a global rule). `.opencode/opencode.jsonc` now loads **only** `AGENTS.md` as
    standing instructions; everything else is pulled in on demand.
  - **Dedup.** `mindflow-conventions`, `background-jobs`, and `rag-quality` skills converted to concise
    checklists that point at the canonical `WORKFLOW.md` sections; duplicated rule text removed.
  - **Workflow right-sizing.** `WORKFLOW.md` §4 lifecycle collapsed 12 → 6 steps (Specify · Branch ·
    Implement · Verify · Review · Close out); §18.2 History now distinguishes a one-line routine entry
    from a full milestone entry.
  - **Automation.** New `pnpm verify` (lint → format → typecheck → test → build) and `pnpm docs:check`
    (`scripts/docs-check.mjs` — link resolution, ADR index sync, stale archived-path scan, requirement-ID
    uniqueness). CI now calls `pnpm verify` and `pnpm docs:check`; the duplicate API test run was removed.
    Added `.github/PULL_REQUEST_TEMPLATE.md` carrying the Definition-of-Done checklist.
  - **ChatGPT/Codex mirror.** New `.codex/` folder with harness-native entry points (skills, agents,
    commands) that point at the canonical `.opencode/` playbooks so the two cannot drift.
  - **Eval seam.** New `evals/README.md` (datasets/ + runners/ + prompts/ + results/) and a `.gitignore`
    entry, so retrieval/faithfulness/citation evaluation has a home before PRD-05/06/07 are built.
  - **Drift fixes.** `README.md` status and package list corrected (observability/validation exist);
    `TECH_STACK_AND_ENGINEERING.md` §30 no longer keeps a second ADR list that collides with the real
    ADR-019; `CI_PIPELINE.md` updated to the new CI steps; `eslint.config.js` gained a Node-globals block
    for repo scripts.
- **Verification:** `pnpm verify` passed (lint · format:check · typecheck · test 19 passed · build);
  `pnpm docs:check` passed (72 markdown files). `prettier --write` applied to touched files.
- **Deviations:** None to product intent. Process rules were consolidated, not changed in substance
  (approval policy, workspace scoping, idempotency, and citation rules are unchanged; they simply have
  one home each now).
- **Known limitations:** The eleven unbuilt PRDs and the long tech-stack sections were left at full depth
  (JIT-thinning of PRDs is a separate, opinionated pass). The `.codex/` skills are wrapper entry points.

### 2026-12-19 — PRD condensation (just-in-time) + PRD-01 redesign opened

- **Branch:** local work on `main` (docs only; no code, no branch yet).
- **What shipped:** Condensed the eleven unbuilt PRDs (02–12) to one page each and archived the originals.
  - **Why:** documentation volume was outpacing code. Per the just-in-time rule (`WORKFLOW.md` §5.3),
    unbuilt PRDs should stay short and be fleshed out when their turn comes.
  - **How:** each condensed PRD keeps its stable requirement IDs verbatim plus a Scope, MVP boundary,
    open questions, and dependencies. Full prior text copied to `docs/_archive/prds/` (never deleted).
    `docs/_archive/README.md` updated. PRD-01 left full — it is under active redesign.
  - **Modules flagged deferred** in the condensed set: PRD-08 (Workflows), PRD-10 (Integrations),
    PRD-11 (Security/Governance as a dedicated module — its enforcement is not deferred), PRD-12
    (Notifications). The current build set is PRD 01–07 and 09.
- **Redesign opened:** began a from-scratch grilling of PRD-01 (all decisions re-open, including Q21).
  Decisions are being put to the product owner via selectable options with pros/cons and recommendations.
  No PRD-01 text changed yet; the rewrite is applied once decisions are confirmed.
- **Verification:** `pnpm docs:check` passed (72 markdown files); `prettier --check` clean on touched docs.
- **Deviations:** none to product intent — this is a documentation restructure plus the start of a
  design conversation.
- **Known limitations:** PRD-01 still reflects the pre-redesign design until its decisions are confirmed.

### 2026-12-19 — PRD-01 decision review (redesign confirmed) + build order, DB, UI gate

- **Branch:** local work on `main` (docs only; no code, no branch yet).
- **What shipped:** Re-ran the PRD-01 module grilling decision by decision with the product owner. The
  from-scratch pass **confirmed** the 2026-12-09/13 design (application-owned auth; email+password +
  Google/GitHub OAuth; hybrid access/refresh sessions with a 15 s grace window; argon2id; prove-inbox-
  control linking; email verification machinery with the gate off; password reset via the dev log
  transport; deletion request now, Suspended modeled only; auth-side onboarding handoff). New specifics:
  - **Build order (core-first):** S1 data layer → S2 credentials/sessions → S6 account/profile → S7
    onboarding/UI, then S3/S4 email and S5 OAuth. Slice IDs unchanged.
  - **Database:** development and production use **Neon branches** (dev branch locally; a separate
    production branch); `docker-compose` Postgres remains an offline alternative.
  - **UI:** the auth UI is **prototyped and reviewed before implementation**.
- **Verification:** `pnpm docs:check` passed; `prettier --check` clean on the touched docs.
- **Deviations:** none to product intent — the review confirmed the existing design and fixed the build
  order, DB target, and UI gate.
- **Known limitations:** PRD-01 remains unimplemented; the UI prototype is the next step.
### 2026-12-19 — PRD-01 slice S1 shipped (Prisma data-layer bootstrap)

- **Branch/merge:** `feature/auth-s1-database-bootstrap` @ `be89e62` (local; not pushed/merged).
- **What shipped:** PRD-01 slice **S1** (`docs/prds/prd-01-slices/S1-database-bootstrap.md`).
  - New package `@mindflow/database`: `prisma/schema.prisma` (User, Session, OAuthIdentity,
    EmailVerificationToken, PasswordResetToken; `UserStatus` + `OAuthProvider` enums), the `init_auth`
    migration, a typed client singleton (`src/client.ts`), a barrel (`src/index.ts`), and
    package/tsconfig files.
  - **Neon:** created project `mindflow` (org `blue-feather-40589090`, id `lucky-union-73848976`,
    AWS us-east-2) with a default **production** branch (`br-calm-rice-bn27g709`) and a child **dev**
    branch (`br-floral-dew-bndqffmz`, auto-delete off). The `init_auth` migration was applied to the
    **dev** branch; the gitignored local `.env` points `DATABASE_URL` at the dev branch's pooled string.
  - API wiring: `apps/api` depends on `@mindflow/database`; `DATABASE_URL` is now a required env var;
    `/ready` probes the DB (`SELECT 1`) and returns 503 with `database: down` on failure; `health.ts`
    was refactored to an injectable `createHealthRouter(checkDatabase)` factory.
- **Verification:** `pnpm verify` passed (lint · format:check · typecheck · test 21 passed · build);
  `pnpm docs:check` passed (72 files); `prisma:validate` passed; `prisma migrate status` reports up to
  date against the Neon dev branch. Live smoke test: the built API (pointed at the Neon dev branch)
  returned `/health` -> `{status:"ok"}` and `/ready` -> `{status:"ready",dependencies:{database:"up"}}`.
- **Deviations:** none to the slice spec. Using Neon branches instead of local Docker matches the
  2026-12-19 decision. `REFRESH_ROTATION_GRACE_MS` and the rest remain S2 concerns.
- **Known limitations:** No auth endpoints or logic yet (S2+). The migration is applied to the dev
  branch only; the production branch has no schema until a deploy step runs `prisma migrate deploy`.
  `DATABASE_URL` (a live credential) lives only in the gitignored `.env`.


