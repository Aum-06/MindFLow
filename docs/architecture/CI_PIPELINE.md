# MindFlow AI — CI Pipeline Explained

**Document Type:** Technical Documentation
**Status:** Draft for Review
**Companion:** [`TECH_STACK_AND_ENGINEERING.md`](./TECH_STACK_AND_ENGINEERING.md) §23, [`ENGINEERING_STANDARDS.md`](./ENGINEERING_STANDARDS.md)

A short orientation to the automation that runs on every push to GitHub: what runs, why it exists, and
where each piece is configured. No secrets, no tokens — configuration only.

---

## 1. What runs, and when

Three **independent** automations are configured in `.github/`. Because they are independent, several
checks can fail at the same time from unrelated causes.

| Automation | Trigger | Question it answers | Config |
|---|---|---|---|
| **CI** | push to `main`, every pull request | Does the code still work? | [`.github/workflows/ci.yml`](../../.github/workflows/ci.yml) |
| **Security** | push to `main`, every pull request, weekly schedule | Any leaked secret or code vulnerability? | [`.github/workflows/security.yml`](../../.github/workflows/security.yml) |
| **Dependabot** | weekly schedule | Are dependencies out of date? | [`.github/dependabot.yml`](../../.github/dependabot.yml) |

A red check on GitHub almost always maps to exactly one of these three.

## 2. CI — `lint · typecheck · test · build`

Runs the standard verification gate (`WORKFLOW.md` §7) on a clean Ubuntu runner:

```
pnpm install --frozen-lockfile → pnpm verify (lint → format:check → typecheck → test → build)
  → docs:check → test:coverage
```

`pnpm verify` is the **single entry point** for the code gate — run the same command locally. `docs:check`
validates documentation consistency (link resolution, ADR index sync, stale archived-path references,
requirement-ID uniqueness); see `scripts/docs-check.mjs`.

**Reading a failure:**

- **Fails in under ~10 seconds** → the job died in *setup*, before any real check ran. Look at the
  first failed step (usually `pnpm/action-setup`), not at your code.
- **Fails at a named step** (`Lint`, `Typecheck`, `Test`, `Build`) → reproduce locally with the same
  command. Whatever passes locally but fails remotely is an environment or dependency issue.

pnpm's version comes from `package.json` `"packageManager"` (`pnpm@9.11.0`). Do **not** also set
`version:` in the workflow — specifying both fails with `ERR_PNPM_BAD_PM_VERSION`.

## 3. Security — CodeQL and gitleaks

Two separate jobs:

- **CodeQL** (GitHub-native) — static analysis for vulnerability patterns in the TypeScript sources.
- **gitleaks** — scans the working tree **and full git history** for committed credentials
  (tokens, API keys, private keys), including fuzzy "looks like an API key" rules.

gitleaks runs as the **pinned CLI**, not the `gitleaks-action` wrapper: the wrapper's exit-code handler
can fail the job with `Unexpected exit code [1]` even when it finds nothing. The CLI is deterministic —
it exits non-zero only on a real finding.

**Rules and exceptions** live in [`.gitleaks.toml`](../../.gitleaks.toml). It extends the default rule
set and allowlists placeholder-only files (`.env.example`, `docker-compose.yml`) whose example values
trip generic rules but are never real credentials. Real values stay in gitignored `.env`
(`WORKFLOW.md` §12).

Local run:

```bash
gitleaks git . --config .gitleaks.toml --redact --verbose
```

## 4. Dependabot — dependency update PRs

Dependabot is a GitHub bot. It reads `.github/dependabot.yml`, finds outdated dependencies, and **opens
a pull request per update** (grouped for dev dependencies). Those PRs and their branches come from the
bot — not from any human.

- Each PR runs the same CI + Security checks.
- A PR auto-closes when the upgrade is already satisfied on `main` (e.g. applied manually first).
- Behavior is tunable: `open-pull-requests-limit`, `groups`, `ignore`.

**Currently ignored:** major upgrades of `typescript` (5.x → 7.x). TypeScript 7 is a Go-native compiler
rewrite; it breaks the toolchain today (`typescript-eslint` 8.x refuses it, and `tsc` no longer resolves
Node types by default). The move to 7.x must be a deliberate, standalone migration — not a bot PR.
Minor and patch updates still flow.

## 5. Common symptoms → causes

| Symptom | Likely cause | Fix |
|---|---|---|
| CI red, fails in seconds at `pnpm/action-setup` | Duplicate pnpm version (workflow + `packageManager`) | Remove `version:` from the action |
| Secret scan red, SARIF shows no findings | gitleaks-action exit-code wrapper | Run the pinned CLI (already done) |
| Secret scan red on `.env.example` | Placeholder value trips a generic rule | Allowlist path in `.gitleaks.toml` |
| Many new branches / PRs you didn't create | Dependabot doing its job | Review, merge, or close — they are normal |
| PR from Dependabot breaks `typecheck`/`lint` | Major-version toolchain incompatibility | Close it; add an `ignore` rule with a comment |

## 6. Housekeeping rules

- **Actions must stay off deprecated Node runtimes.** GitHub deprecates Node-based actions in waves;
  update `actions/checkout`, `actions/setup-node`, `pnpm/action-setup`, `github/codeql-action`, and
  `gitleaks-action` when Dependabot proposes it (those upgrades are safe and were applied 2026-12-06).
- **A green check is only meaningful if the log shows the real steps ran.** Confirm step names before
  trusting a status.
- Workflow files are validated in this repository with `actionlint`.
