# S7 — Onboarding Handoff (Auth-side) + Frontend Wiring

**PRD:** PRD-01 · **Requirements:** AUTH-015 (partial) · **Depends on:** S2–S6 · **Completes with:** PRD-02/03/06 · **Branch:** `feature/auth-s7-onboarding-handoff` · **Status:** Stub

> **Stub — expand to a full spec before building** (`WORKFLOW.md` §5.3). Decisions below are already made
> and must not be re-litigated.

## Goal

PRD-01 owns only the **auth-side handoff**: from "authenticated user with no workspace" **into** the
workspace-selection/creation step. Steps after that belong to their modules (create/join workspace →
PRD-02; upload → PRD-03/04; assistant discovery → PRD-06). This slice also wires the **frontend auth flow**
and the **Vite dev proxy** so the journey works in the browser.

## Decisions already made (keep)

- Backend: minimal, **resumable** onboarding state for the authenticated user + a state endpoint the SPA
  can resume from. Must **not fabricate** workspace data.
- Frontend: Vite dev proxy (`/api` → `:4000`) so the refresh cookie is **first-party**; API base URL
  becomes same-origin (`/api`); access token held in memory; routes `/register`, `/login`, `/verify-email`,
  `/reset-password`, authenticated shell + `/onboarding`; forms via RHF + Zod; loading/empty/error states.
- Workspace-selection is a **clearly-marked placeholder** until PRD-02.

## Explicit boundaries

No workspace creation/membership/upload implementation here; no invented workspace fields.

## Done when (expand into tests)

- After authenticating, a user with no workspace is routed to the handoff, resumable across refresh.
- Login works in-browser via the proxy with zero console errors; dev verification/reset links reachable.
- Gate: `lint + format:check + typecheck + test + build` + browser round-trip.

## Completion note

AUTH-015 is **not fully closed** here — mark it in-progress until PRD-02 provides the workspace step. Record
this partial completion in `context/current-feature.md` History.
