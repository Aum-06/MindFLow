# MindFlow AI

MindFlow is a workspace for collecting knowledge, searching it, and using retrieved sources in an assistant, research tasks, and workflows. This checkout contains the TypeScript app skeleton. The product modules are planned.

## Local development

Use Node 22.12 or later and pnpm 9.11.0 (pinned in package.json). On first setup, copy `.env.example` to `.env` and fill in development values. Run from the repository root:

```sh
pnpm install --frozen-lockfile
docker compose up -d
pnpm dev
```

To run one app, use `pnpm --filter @mindflow/web dev`, `pnpm --filter @mindflow/api dev`, or `pnpm --filter @mindflow/worker dev`. Shared packages live under `packages/`.

## Deliver a feature

[Copy a Codex prompt](docs/PROMPTS.md) for planning, implementation, review, handoff or release.

Start at [progress](docs/PROGRESS.md). The [roadmap](docs/planning/README.md) links release phases, dependencies and open decisions. The [architecture overview](docs/architecture/OVERVIEW.md) indexes technical decisions.

```mermaid
flowchart TD
  A[Product knowledge and roadmap] --> B[Review module PRD]
  B --> C[Resolve decisions and design]
  C --> D[Plan slices]
  D --> E[Approve next slice]
  E --> F[Implement and test]
  F --> G[Verify]
  G -->|Fail| F
  G -->|Pass| H[Independent review]
  H -->|Changes needed| F
  H -->|Ready| I[PR and approved merge]
  I --> J[Record evidence and progress]
  J -->|Next slice| E
  J -->|Next module| B
```

| Codex skill | Result |
| --- | --- |
| `$write-prd` | Draft or update one module with stable requirement IDs |
| `$grill-module` | Resolve product choices one at a time |
| `$plan-module` | Map requirements and prerequisites to PLAN.md |
| `$plan-slice` | Prepare the next brief for approval |
| `$implement-slice` | Build one approved change and run focused tests |
| `$verify-slice` | Check acceptance cases, run `pnpm verify` and request independent review |
| `$close-slice` | Prepare the PR, then reconcile the plan and progress after merge |

For a small fix start with the failing test. The main agent owns edits. Use `requirements_reader` for a disputed requirement, `architect` for design alternatives, `change_reviewer` for independent review and `security_reviewer` for sensitive changes. Definitions live in `.codex/agents/` and `.agents/skills/`.

To resume in a fresh session, ask “Read progress and continue the active slice from its recorded base.” Check Git and test evidence before trusting a status. Keep detailed history in the linked PR. Push and merge require approval.
