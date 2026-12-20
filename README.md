# MindFlow AI

MindFlow is a knowledge workspace for turning documents into searchable sources, cited answers, research reports and repeatable workflows.

**Project status — foundation stage.** The web app, API and worker skeletons are in place alongside shared validation, logging and CI. Email/password authentication is in progress; knowledge features are planned. Follow [development progress](docs/PROGRESS.md) for the current scope.

## What we're building

Imagine uploading a set of project reports, asking which milestones slipped, and opening the passages behind each answer. MindFlow aims to support that journey from upload to a recurring research brief.

- **Knowledge Hub** organizes documents and tracks processing.
- **Search and retrieval** find relevant passages within the user's workspace.
- **Assistant and research** use those passages to produce answers and reports with traceable sources.
- **Workflows** turn repeated research tasks into reusable steps.

## Run locally

Use Node.js 22.12 or later and pnpm 9.11.0. Copy `.env.example` to `.env` and set `DATABASE_URL` to a migrated development PostgreSQL database. Set `AUTH_JWT_SECRET` to a unique, randomly generated secret of at least 32 characters, `AUTH_ALLOWED_ORIGINS` to the web origin (normally `http://localhost:5173`). Keep `.env` private and use separate production credentials. The API requires these values at startup; see the [database setup](packages/database/README.md).

```sh
pnpm install --frozen-lockfile
pnpm dev
```

Open `http://localhost:5173`. The web development server proxies `/api` to the API on port 4000. S02 uses in-memory rate limits: they reset when the API restarts and are not shared across instances.

## Explore the repository

| Path | Purpose |
| --- | --- |
| [Web](apps/web) | React and Vite frontend |
| [API](apps/api) | Express service and health endpoints |
| [Worker](apps/worker) | BullMQ background processing scaffold |
| [Packages](packages) | Shared TypeScript libraries |

See the [product vision](docs/product/MINDFLOW_PRODUCT_KNOWLEDGE.md), [roadmap](docs/planning/README.md) and [architecture decisions](docs/architecture/OVERVIEW.md). For setup details, verification and a complete example with prompts, read the [development workflow](WORKFLOW.md).
