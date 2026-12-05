# ADR-003 — Production Quality Gates from the Start

**Status:** Proposed
**Date:** 2026-12-05
**Deciders:** (pending review)
**Related:** [`ENGINEERING_STANDARDS.md`](../ENGINEERING_STANDARDS.md), [`../../../WORKFLOW.md`](../../../WORKFLOW.md)

---

## Context

The project intent is production-grade from the beginning. Quality bars added late are expensive to
retrofit and tend to be skipped. The skeleton is small, so establishing gates now is cheap.

## Problem

Decide when and how strictly to enforce lint, format, type, test, coverage, and security checks — and where
they bind (local hooks, CI, branch protection).

## Options considered

1. **Strict from the start** — blocking CI (lint, format, typecheck, test, build) + coverage thresholds +
   commit hooks + security scanning. Pros: prevents drift; cheap now. Cons: slightly slower to satisfy.
2. **Advisory now, strict later** — tools run but do not block. Pros: frictionless early. Cons: debt
   accrues; "later" slips.
3. **CI-only, no local hooks.** Pros: single enforcement point. Cons: broken commits land on branches;
   slower feedback.

## Decision

Enforce **strict, blocking gates from the start**:

- CI on every PR and on `main`: `install --frozen-lockfile → lint → format:check → typecheck → test → build`.
- **Coverage thresholds** on modules with real logic (starting with the API at 70%).
- Commit hooks: `lint-staged` (pre-commit) and `commitlint` with Conventional Commits (commit-msg).
- Security workflow: CodeQL + Gitleaks; Dependabot for npm and GitHub Actions.
- `main` is protected; all work on short-lived branches.

## Trade-offs

- Contributors must keep the gate green before merging — intentional friction.
- Coverage thresholds can encourage writing tests; they can also encourage low-value tests — mitigated by
  the requirement to test meaningful logic (WORKFLOW.md §6.6).

## Consequences

- Positive: consistent quality; secrets and vulns caught early; predictable history.
- Negative: an extra step before every commit; hooks require Husky to be installed (`pnpm prepare`).
- Follow-up: raise coverage thresholds as code lands; add E2E/Playwright gating later.

## Revisit conditions

- A gate proves counterproductive (e.g. coverage thresholds driving low-value tests).
- CI runtime becomes a bottleneck worth caching around.
