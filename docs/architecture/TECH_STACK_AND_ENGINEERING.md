# MindFlow AI — Technical Stack and Engineering Architecture

**Document Type:** Technical Architecture / Engineering Standards
**Status:** Proposed Baseline — Requires Review
**Product:** MindFlow AI
**Primary Language:** TypeScript
**Architecture Style:** Modular Monolith
**Repository Strategy:** TypeScript Monorepo
**Deployment Strategy:** Independently deployed frontend, API, and worker

> This is a **technical** document. Product behavior lives in `docs/product/` and `docs/prds/`.
> Do not move technology decisions into product PRDs unless a technical constraint changes product behavior.

---

# 1. Purpose

Define the proposed technology stack, infrastructure services, engineering tools, and architectural
standards for MindFlow AI. It is the technical source of truth for developers and AI-assisted tools.

It covers: languages/runtimes, frontend, backend, database/storage, AI/LLM infrastructure, agent
orchestration, search/RAG, background jobs, logging/observability, error monitoring, metrics/alerting,
security, testing, CI/CD, deployment/hosting, operations, and development tooling.

It also states which tools are **Selected**, **Optional**, **Future**, or **Alternative**.

## 1.1 Selection principles

1. Prefer managed infrastructure where it reduces operational overhead.
2. Prefer open standards and provider-neutral interfaces where practical.
3. Avoid multiple tools solving the same problem without a clear reason.
4. Keep business logic independent of external service SDKs.
5. Prefer simple, maintainable architecture over premature distributed-system complexity.
6. Make reliability, security, observability, and testing part of the initial design.
7. Keep API and worker independently deployable.
8. Keep model providers and model identifiers configurable.
9. Make infrastructure decisions explicit and documented.
10. Do not introduce a dependency merely because it is popular.

## 1.2 Decision categories

- **Selected:** part of the proposed baseline.
- **Optional:** introduce only when a feature requires it.
- **Future:** not required for the initial implementation.
- **Alternative:** a possible replacement requiring an explicit architecture decision.

A selected technology is still subject to version compatibility, pricing, regional availability, and
technical validation before provisioning.

---

# 2. High-Level Technology Stack

| Layer | Technology | Responsibility | Status |
|---|---|---|---|
| Language | TypeScript | Application development | Selected |
| Runtime | Node.js LTS | API, worker, tooling | Selected |
| Package manager | pnpm | Dependency management | Selected |
| Monorepo | pnpm workspaces | Shared application packages | Selected |
| Task orchestration | Turborepo | Workspace task caching/orchestration | Optional |
| Frontend | React | User interface | Selected |
| Build tool | Vite | Dev and production builds | Selected |
| Styling | Tailwind CSS v4 | Styling and design system | Selected |
| UI components | shadcn/ui | Reusable accessible components | Selected |
| UI primitives | Radix UI | Accessible component behavior | Selected |
| Icons | Lucide React | Application icons | Selected |
| Routing | React Router | Frontend routing | Selected |
| Server state | TanStack Query | API state and caching | Selected |
| Forms | React Hook Form | Form state | Selected |
| Validation | Zod | Runtime validation and contracts | Selected |
| Charts | Recharts | Analytics visualization | Selected |
| Backend | Express | REST API | Selected |
| API docs | OpenAPI | API contract documentation | Selected |
| API docs UI | Swagger UI | Interactive API docs | Optional |
| Database | Neon PostgreSQL | Relational data | Selected |
| ORM | Prisma | Database access and migrations | Selected |
| Vector search | pgvector | Embedding storage and similarity search | Selected |
| Cache/queue backend | Railway Redis | Queue state and selected caching | Selected |
| Background jobs | BullMQ | Async task execution | Selected |
| Object storage | Cloudflare R2 | Documents and generated artifacts | Selected |
| Authentication | Application-owned (roll your own) | User identity and sessions | Selected (supersedes Clerk; Q21) |
| Authorization | Application RBAC | Workspace and resource permissions | Selected |
| AI application SDK | Vercel AI SDK | LLM calls, streaming, tools, structured output | Selected |
| Initial AI provider | OpenAI API | Text generation and embeddings | Selected |
| Agent orchestration | LangGraph.js | Stateful multi-step research workflows | Selected (Research Agent) |
| Agent abstractions | LangChain.js | Optional model/prompt/tool integrations | Optional |
| Web search | Tavily | External research | Selected |
| AI observability | Langfuse | LLM traces, evaluations, prompt management | Selected |
| Application errors | Sentry | Error and performance monitoring | Selected |
| Structured logging | Pino | Application logs | Selected |
| Telemetry | OpenTelemetry | Traces/metrics instrumentation | Selected |
| Telemetry collector | Grafana Alloy | Collection/forwarding | Optional initially |
| Metrics backend | Prometheus-compatible | Metrics storage/querying | Selected capability |
| Metrics collection | Prometheus | Scraping/storage | Optional deployment |
| Log aggregation | Grafana Loki | Centralized logs | Optional deployment |
| Trace backend | Grafana Tempo | Distributed traces | Optional deployment |
| Dashboards | Grafana | Metrics/logs/traces visualization | Selected capability |
| Product analytics | PostHog | Product events and behavior | Selected |
| Email | Resend | Transactional email | Selected |
| Frontend hosting | Vercel | React app deployment | Selected |
| API hosting | Railway | Express API deployment | Selected |
| Worker hosting | Railway | BullMQ worker deployment | Selected |
| CI/CD | GitHub Actions | Validation and deployment | Selected |
| Containers | Docker | Containerization | Selected |
| Local infra | Docker Compose | Local service dependencies | Selected |
| Unit testing | Vitest | Unit and integration testing | Selected |
| React testing | React Testing Library | Component behavior | Selected |
| API testing | Supertest | HTTP API testing | Selected |
| Browser testing | Playwright | End-to-end testing | Selected |
| Mock API layer | MSW | Frontend network mocking | Optional |
| Dependency security | Dependabot | Dependency update alerts | Selected |
| Static security | GitHub CodeQL | Code security analysis | Selected |
| Secret scanning | Gitleaks | Detect accidental secret commits | Selected |

---

# 3. Repository and Application Structure

TypeScript monorepo:

```text
mindflow-ai/
├── apps/
│   ├── web/        # React + Vite frontend
│   ├── api/        # Express REST API
│   └── worker/     # BullMQ worker
├── packages/
│   ├── database/   # Prisma schema + client
│   ├── shared/     # Shared domain types/utilities
│   ├── validation/ # Shared Zod schemas
│   ├── ai/         # AI adapters, prompts, RAG
│   ├── observability/
│   └── config/
├── infrastructure/ # docker/, observability/, scripts/
├── docs/           # product, prds, planning, architecture
├── context/        # coding-standards, ai-interaction, current-feature
├── .github/workflows/
├── docker-compose.yml
├── pnpm-workspace.yaml
├── turbo.json
├── package.json
├── .env.example
├── AGENTS.md
└── WORKFLOW.md
```

This is a logical target. **Do not create every package immediately.** Create packages when there is a
real shared responsibility; avoid empty abstractions.

Each backend module may contain: `routes/`, `controllers/`, `services/`, `repositories/`, `schemas/`,
`types/`, `tests/`.

---

# 4. Frontend

## 4.1 React + Vite + TypeScript

Responsibilities: UI, client-side routing, auth-aware layouts, workspace switching, Knowledge Hub, AI
conversations, research, workflow management, analytics dashboards.

Strict TypeScript; avoid `any`; explicit types at module boundaries; runtime validation for external data.

## 4.2 Tailwind CSS v4

- Consistent design-token system; theme in CSS (`@theme`), never a `tailwind.config.ts`.
- Avoid arbitrary values when a token applies; extract reusable components for meaningful patterns.
- Intentional responsive behavior; keyboard navigation and accessibility.

## 4.3 shadcn/ui + Radix UI

Reusable accessible components (dialog, dropdown, select, popover, tooltip, tabs, command, sheet,
toast, data table, form controls). Generated components are repository source and are reviewed/maintained.

## 4.4 React Router

Public, protected, workspace, knowledge, assistant, research, workflow, and settings routes, with
route-level layouts and feature-oriented organization. **Do not** use Next.js Server Components/Actions.

## 4.5 TanStack Query

Server state: requests, caching, invalidation, mutations, loading/error states, pagination, infinite
queries, refetching. Not a replacement for every form or local UI state.

## 4.6 React Hook Form + Zod

Forms and validation; shared validation contracts; **validate again on the server**. Frontend validation
is for UX, not security.

## 4.7 Frontend testing

Vitest, React Testing Library, Playwright, MSW where useful. Test user-visible behavior. Critical
journeys: authentication, workspace switching, document upload, document organization, AI conversation,
citation navigation, research report review, workflow execution history.

---

# 5. Backend

## 5.1 Node.js + Express + TypeScript

Modular monolith. Initial modules: `auth`, `users`, `workspaces`, `memberships`, `documents`,
`collections`, `ingestion`, `search`, `assistant`, `research`, `workflows`, `integrations`, `analytics`,
`notifications`, `audit`.

## 5.2 Responsibility separation

- **Routes:** endpoints + middleware.
- **Controllers:** parse context, invoke services, translate to HTTP.
- **Services:** business logic, coordinate repositories/providers, enforce rules.
- **Repositories:** persistence only.
- **Schemas:** validate requests and external data.

No complex business logic in route handlers.

## 5.3 API validation

Zod for params, query, body, env vars, webhook payloads, AI structured outputs, external responses, and
job payloads. Consistent error response structures.

## 5.4 API documentation

OpenAPI as the contract: endpoint, method, params, bodies, auth, authorization, errors, pagination.
Swagger UI for local/controlled exploration.

## 5.5 Security middleware

Authentication, authorization, request validation, security headers (evaluate Helmet), explicit CORS
(never wildcard for authenticated production APIs), rate limiting, request IDs, error handling, request
logging. Rate-limit sensitive endpoints: login-related, upload initiation, AI generation, research
execution, workflow execution, invitations. Redis-backed limits where multiple API instances require them.

---

# 6. Authentication and Authorization

## 6.1 Application-owned authentication

Authentication is **application-owned** (decision Q21, 2026-12-06), superseding the earlier Clerk baseline
(planned but never recorded). The application implements registration, login/logout, session/token issuance and
rotation, password hashing, email verification, and password reset. Credentials are **email + password plus
consumer Google and GitHub sign-in** (amended 2026-12-09); passwords are hashed with argon2id and sessions use
a short-lived access credential with a rotating refresh credential (ADR-019). **Enterprise SSO/SCIM and
arbitrary external identity providers remain out of scope initially** (PRD-01 §4). These decisions are
recorded in their own ADRs: `ADR-010` (application-owned authentication, accepted) and `ADR-019`
(session and token strategy); see `docs/architecture/adr/`.

## 6.2 MindFlow authorization

MindFlow owns authorization regardless of the authentication mechanism. It implements: user-to-workspace
membership, workspace roles, resource ownership, resource-level access where required, authorization
policies, and tenant isolation.

## 6.3 Authorization rules

Every protected operation verifies: (1) identity, (2) active workspace, (3) membership, (4) required
role/permission, (5) resource ownership/access. Never trust a frontend-supplied workspace ID. Never use
an unguessable resource ID as authorization. **Workers must also enforce workspace and resource scope.**

---

# 7. Database and Storage

## 7.1 Neon PostgreSQL

Primary relational source of truth: users/profiles, workspaces, memberships, roles, documents/metadata,
collections, folders, tags, conversations, research, workflows/executions, notifications, audit, usage.

## 7.2 Prisma

Schema modeling, client access, migrations, relations, transactions, CRUD. Version-control migrations.
Never use `prisma db push` as the shared-environment strategy. Review generated SQL before applying.

## 7.3 pgvector

Embeddings and similarity search (chunk embeddings, semantic retrieval, ranking). Keep embeddings linked
to workspace, document, version, chunk, model, and dimensions. Requires custom SQL migrations and raw SQL
— isolate behind a search/vector repository.

## 7.4 Search strategy

PostgreSQL full-text (lexical) + pgvector (semantic) + hybrid ranking + metadata filters (workspace,
collection, type, tags, dates). Do not add a separate search engine until requirements justify it.

## 7.5 Railway Redis

BullMQ queue storage, selected cache entries, distributed rate limiting, temporary coordination state.
Not a source of truth. Define TTLs. Do not cache authorization-sensitive data without a deliberate
invalidation strategy.

## 7.6 Cloudflare R2

Original documents, generated reports, exported artifacts, future attachments. Private buckets;
server-generated object keys (never trust client paths); presigned URLs only after authorization, with
limited expiration and narrow object permissions. Never store file bytes in PostgreSQL.

---

# 8. Document Processing and Ingestion

Processing is separated from HTTP handling: the API authorizes upload and creates jobs; the worker
extracts and indexes.

## 8.1 Parsing libraries (verify maintenance, licensing, security, quality)

| Format | Candidate |
|---|---|
| PDF | pdfjs-dist or another maintained PDF text-extraction library |
| DOCX | Mammoth |
| TXT | Node.js file/stream APIs |
| Markdown | A Markdown parser when structural parsing is needed |
| HTML | Cheerio or another HTML parser |
| OCR | Tesseract.js or managed OCR — only if scanned-document support is confirmed |

Do not introduce OCR in the first release unless scanned PDFs/images are confirmed. Treat extracted text
as untrusted.

## 8.2 Pipeline

```
Upload request → API authorization → create document record → generate upload URL →
browser uploads to R2 → upload completion verification → enqueue ingestion job →
worker retrieves object → file validation + extraction → normalization → chunking →
embedding generation → persist chunks + vectors → mark document ready
```

## 8.3 Reliability

Every stage has explicit status, error classification, retry policy, idempotency strategy, timeout,
correlation ID, structured logs, and recovery behavior. Duplicate jobs must not create duplicate chunks
or embeddings.

---

# 9. Background Processing and Queue Architecture

## 9.1 BullMQ + Redis

Queues (initial candidates): `document-ingestion`, `document-reprocessing`, `document-deletion`,
`embedding-generation`, `research-execution`, `workflow-execution`, `notifications`.

## 9.2 Worker responsibilities

Validate payloads, load records, check state, enforce workspace scope, execute, persist progress,
retry eligible failures, report permanent failures, avoid duplicate side effects.

## 9.3 Job reliability

Stable job IDs, idempotent processors, bounded retries, exponential backoff, timeouts, concurrency limits,
cancellation where supported, failure inspection, retention policies. **BullMQ is at-least-once — a crash
can re-run a job, so processors must be idempotent. Do not assume exactly-once.**

## 9.4 Queue observability

Waiting/active/completed/failed/stalled jobs, retries, waiting time, duration, worker concurrency, failure
reasons — surfaced on protected operational dashboards.

---

# 10. AI and LLM Infrastructure

## 10.1 OpenAI (initial provider)

Text generation, structured output, embeddings, summarization, assistant responses, research synthesis,
classification, extraction. Model names are configuration-driven; hide provider specifics behind
interfaces.

## 10.2 Vercel AI SDK

Default application-level AI SDK: generation, streaming, structured output, tool calling, provider
integration, token usage, frontend integration. Primary use: Assistant, summarization, classification,
extraction, simple AI workflow steps.

## 10.3 LangChain.js (optional)

Model abstractions, prompt templates, tool integrations, agent loops, middleware. Use only where it
reduces complexity; do not introduce it into every AI call.

## 10.4 LangGraph.js (Research Agent)

Research planning, state management, multi-step execution, internal + external search, evidence
evaluation, synthesis, human approval, retry/recovery, long-running execution. Explicit states/nodes/
transitions.

Rules: bound iterations; persist state; define recovery; explicit tool permissions; validate tool inputs;
no unbounded loops; preserve source references; human approval for consequential actions. LangGraph does
**not** replace BullMQ — BullMQ dispatches application-level jobs; LangGraph governs the internal control
flow of a complex agent run.

## 10.5 Framework boundaries

| Requirement | Preferred technology |
|---|---|
| Simple model generation | Vercel AI SDK |
| Streaming assistant response | Vercel AI SDK |
| Structured extraction | Vercel AI SDK + Zod |
| Simple model tool calling | Vercel AI SDK |
| Standard agent abstraction | LangChain, if justified |
| Complex stateful research workflow | LangGraph |
| LLM tracing and evaluation | Langfuse |
| Background execution | BullMQ |

Avoid building duplicate agent loops across SDKs for the same feature.

---

# 11. RAG and Knowledge Retrieval Architecture

## 11.1 Responsibilities

Query interpretation, scope resolution, query embedding, lexical retrieval, vector retrieval, hybrid
ranking, context selection, grounded generation, citation mapping.

## 11.2 Flow

```
Question → resolve workspace/access → interpret query → embed query →
(full-text search + vector search) → hybrid ranking → context selection →
LLM generation → citation mapping → response
```

## 11.3 Rules

Filter by workspace and permissions **before** content reaches the model. Preserve document/chunk
references and page/section metadata. Avoid duplicate chunks in context. Measure relevance and citation
correctness. Never claim an answer is source-backed when evidence doesn't support it. Treat document
content as untrusted.

## 11.4 Future enhancements (not initial)

Cross-encoder reranking, query rewriting, multi-query retrieval, parent-child chunks, contextual
compression, knowledge-graph retrieval, advanced metadata filtering.

---

# 12. External Research

## 12.1 Tavily

Web search, result retrieval, page extraction where supported, source metadata, external evidence.
Normalize results into application-owned types; store URL, title, type, retrieval timestamp, excerpt,
and research-task reference.

## 12.2 Source reliability

Never assume a result is correct. Preserve URLs, identify the source, separate facts from inferences,
detect conflicts where possible, avoid fabricated citations, state limitations.

---

# 13. AI Observability, Evaluation, and Prompt Management

## 13.1 Langfuse

Central AI observability/evaluation: traces, generations, prompt tracking, token usage, cost, latency,
tool calls, datasets, evaluation experiments, prompt/version management. Instrument Assistant, Research
Agent, and AI-enabled workflows.

## 13.2 Trace structure

Assistant: request → query processing → retrieval (embedding, full-text, vector, ranking) → context
construction → LLM generation → citation mapping → response.
Research: execution → planning → internal search → external search → evidence evaluation → additional
search → synthesis → report generation → citation validation.

## 13.3 Evaluation

Datasets for retrieval relevance, answer correctness/faithfulness, citation correctness, context
relevance, research source quality/completeness, tool-call correctness, workflow output correctness.
Combine deterministic checks, human-reviewed examples, and model-based evaluators — never LLM-as-judge
alone.

## 13.4 Prompt management

Versioned prompts; reviewable changes; explicit model config; evaluation on important changes; rollback path.

## 13.5 AI privacy

Do not automatically capture full documents, private prompts, credentials, or sensitive outputs in
observability systems. Define redaction/capture policies; prefer stable internal IDs.

---

# 14. Application Logging

## 14.1 Pino

Structured logging for API, worker, scheduled tasks, integration adapters. JSON logs in deployed envs.

## 14.2 Levels

`fatal`, `error`, `warn`, `info`, `debug`, `trace`. Production levels configurable; avoid verbose debug by default.

## 14.3 Required context

Timestamp, severity, service, environment, request ID, trace/span ID, workspace ID, safe user ID, job ID,
operation, duration, outcome.

**Do not log:** passwords, tokens, API keys, session cookies, payment credentials, presigned URLs,
unredacted sensitive document contents.

## 14.4 Correlation IDs

Every incoming request has a request ID, propagated into service/DB/queue/AI/external calls and worker
execution, so a request remains traceable across the API/worker boundary.

---

# 15. Application Error Monitoring

## 15.1 Sentry

Frontend/backend/worker exceptions, unhandled rejections, performance/transaction tracing, release
tracking, grouping/alerting.

## 15.2–15.3 Capture policy

Frontend: render errors, unhandled exceptions, failed API ops, relevant performance, critical-journey
failures (session replay only with privacy controls). Backend/worker: unhandled errors, request/worker/
integration failures, bottlenecks. Do not report expected validation failures or normal business outcomes
as high-severity exceptions.

## 15.4 Sentry + OpenTelemetry

Use deliberate instrumentation ownership to avoid duplicate transactions/spans/errors.

---

# 16. OpenTelemetry

Standard instrumentation layer for traces and context propagation; not a dashboard or storage DB.

Instrument: Express requests, HTTP clients, PostgreSQL, Redis, BullMQ, AI provider calls, Tavily calls,
document processing. Use semantic attributes; avoid high-cardinality labels. Propagate W3C Trace Context;
carry trace context in validated job metadata across the queue boundary (never treat it as authorization).
Initialize telemetry before instrumented modules; each app initializes its own SDK; shut down gracefully.

---

# 17. Metrics, Prometheus, and Grafana

## 17.1 Prometheus

HTTP request count/duration/errors, DB connections, queue depth, job duration/failures, worker
concurrency, provider duration, AI request count, process memory/CPU. Histograms for latency. Avoid
high-cardinality labels (user/doc/request IDs, arbitrary URLs).

## 17.2 Grafana dashboards

Application (request rate, errors, latency, availability), Database (connections, query latency, pool,
errors), Worker (queue depth, throughput, failures, duration, availability), AI (requests, provider
failures, latency, tokens, estimated cost), Product Ops (processing/research/workflow success, critical
background failures).

## 17.3 Alerting

Elevated error rate, high latency, worker unavailable, growing backlog, repeated ingestion failures, DB
connection exhaustion, external provider failures, AI latency/error spikes, health-check failure.
Thresholds based on observed baselines and service objectives — not guesses.

## 17.4 Grafana ecosystem

Grafana, Prometheus, Loki, Tempo, Alloy, Alertmanager, Pyroscope. Do not deploy all automatically; start
with managed observability and add self-hosted components only when justified.

---

# 18. Logging and Observability Architecture

## 18.1 Signal responsibilities

| Signal | Instrumentation | Backend |
|---|---|---|
| Application logs | Pino | Loki (if deployed) |
| Application traces | OpenTelemetry | Tempo or compatible |
| Application metrics | OTel / Prometheus instrumentation | Prometheus-compatible |
| Exceptions | Sentry SDK | Sentry |
| AI traces | Langfuse | Langfuse |
| Product events | PostHog SDK | PostHog |

## 18.2 Avoid duplicates

Clear ownership (above). Overlap must be deliberate, never indiscriminate.

---

# 19. Product Analytics

## 19.1 PostHog

Events: user signed up, workspace created, document uploaded/processed, AI conversation created, AI
question submitted, research created/completed, workflow created/executed. Allowlisted properties only.
Avoid capturing document contents, prompts, outputs, credentials, or sensitive personal data. Not a
replacement for operational metrics or audit logs.

---

# 20. Email and Notifications

## 20.1 Resend

Transactional email: workspace invitation, reminder, account notifications, research/workflow completion,
usage notifications. Deliver asynchronously where appropriate; track failures/retries; no sensitive
document contents by default.

## 20.2 In-app

Store notification records in PostgreSQL; API-based retrieval initially; add real-time transport only
when UX requires it.

---

# 21. Security Engineering

## 21.1 Principles

Least privilege, defense in depth, server-side authorization, secure defaults, secret isolation, input
validation, auditability, tenant isolation, safe AI tool execution.

## 21.2 API security

Session verification, application authorization, Zod validation, Helmet, explicit CORS, rate limiting,
request size limits, secure cookies, safe error responses, dependency checks.

## 21.3 File security

Validate actual content, restrict types, enforce size limits, private buckets, short-lived presigned URLs,
prevent path traversal, consider malware scanning before production, treat contents as untrusted.

## 21.4 AI security

Retrieved docs/sites are untrusted; they must not override system instructions. Validate tool args; limit
tool permissions; restrict tools to authorized workspace resources; bound agent execution; human approval
for consequential operations; redact sensitive data from traces; don't expose provider secrets.

## 21.5 Secrets

Use deployment secret stores. Never commit secrets. Never place server secrets in Vite-exposed variables.
Separate credentials per environment.

---

# 22. Testing Strategy

- **Vitest:** domain logic, services, validation, utilities, AI adapters (mocked), retrieval ranking,
  workflow logic.
- **React Testing Library:** interactions, loading/validation/accessibility/error/empty states.
- **Supertest:** request validation, auth, authorization, workspace isolation, business rules, error
  handling, pagination, response contracts.
- **Playwright:** signup/login, workspace creation, invitation, upload, search, assistant conversation,
  citation navigation, research execution, workflow execution.
- **Database:** isolated test databases; test migrations; never test against production data.
- **Background jobs:** successful processing, retries, duplicate delivery, idempotency, timeouts, crashes,
  permanent failure.
- **AI evaluation:** versioned dataset; retrieval relevance, citation accuracy, faithfulness, research
  attribution, tool-call correctness, prompt regression. Complements — never replaces — unit/integration tests.

---

# 23. CI/CD and Code Quality

## 23.1 GitHub Actions (PR pipeline)

Checkout → Node → pnpm → install (lockfile) → lint → format check → typecheck → unit tests → integration
tests → validate migrations → build affected apps → selected E2E → security checks → report.

## 23.2 Deployment

Frontend previews per PR; staging deploy for API/worker; production after approval and passing checks.
Controlled release strategy for production migrations.

## 23.3 Quality

ESLint, Prettier, TS strict, Dependabot, CodeQL, Gitleaks, Conventional Commits, protected `main`,
short-lived branches. **AI agents must not commit/push/merge or change protected-branch settings without
explicit approval.**

> The pipeline as **currently configured** (what actually runs on every push, how each check is wired,
> and how to diagnose a failure) is documented in [`CI_PIPELINE.md`](./CI_PIPELINE.md).

---

# 24. Containerization and Local Development

- **Docker:** reproducible images; API and worker deploy separately; multi-stage builds; non-root where
  practical; no dev-only deps in production images.
- **Docker Compose:** local PostgreSQL (pgvector) and Redis; optional local observability. Frontend/API/
  worker can run via pnpm scripts. Local dev must not depend on production credentials.
- **Environment separation:** local, test, preview, staging, production with separate DBs/buckets.

---

# 25. Deployment and Hosting

- **Vercel:** React/Vite frontend (build, static assets, previews, production, env config).
- **Railway API:** persistent Express service with health endpoint, graceful shutdown, structured logs,
  env vars, DB/Redis connectivity, request limits, error monitoring.
- **Railway worker:** separate BullMQ process with independent lifecycle, graceful shutdown, queue health,
  concurrency config, retries, telemetry, health visibility. API and worker share packages but **not**
  in-memory state.
- **Managed services:** Neon (Postgres), Railway (Redis), Cloudflare R2, OpenAI, Tavily, Langfuse,
  Sentry, PostHog, Resend, Vercel, Railway. Verify regions and data-transfer implications first.

---

# 26. Reliability and Operational Engineering

- **Health checks:** liveness, readiness, dependency health. A transient optional provider failure must
  not crash the app.
- **Graceful shutdown:** stop new work, finish/release in-progress work, close DB/Redis, flush
  telemetry/logs, exit within a window.
- **Retries:** only plausibly transient failures; bounded exponential backoff; never blindly retry invalid
  requests, auth failures, or malformed data.
- **Idempotency:** keys/stable IDs for ingestion, report generation, workflow execution, notification delivery.
- **Backups/recovery:** define DB backup, recovery objectives, object lifecycle, retention, queue recovery,
  rollback, deletion. Do not claim a backup strategy exists until configured and tested.

---

# 27. Cost and Usage Management

Track model tokens, embedding usage, search usage, AI request count, research/workflow cost, DB/storage/
Redis usage, observability volume. Define quotas and execution limits; avoid unbounded loops and
uncontrolled parallelism. Use model selection based on task complexity and measured quality/cost. Use
durable application usage records (not metrics systems) for billing-grade accounting.

---

# 28. Initial Observability Deployment Strategy

- **Initial dev:** Pino, Sentry, OpenTelemetry (API+worker), Langfuse, PostHog.
- **Staging:** add application/queue/DB metrics, Grafana dashboards, critical alerts (managed OTLP backend
  if appropriate).
- **Production growth:** evaluate Prometheus, Alloy, Loki, Tempo, Alertmanager, Pyroscope — only with a
  clear operational, residency, or cost reason.

---

# 29. Technologies Explicitly Not Required Initially

Kubernetes, microservices, Kafka, Elasticsearch, a dedicated vector database, multiple Redis providers,
multiple LLM orchestration frameworks in one feature, multiple observability platforms collecting
identical data, self-hosted Grafana stack before need, complex multi-agent orchestration, a dedicated API
gateway, service mesh, event sourcing, CQRS as default, a knowledge-graph database, custom model hosting.

---

# 30. Architecture Decision Records

Create an ADR for each significant decision. Suggested: ADR-001 Modular Monolith; ADR-002 TypeScript
Monorepo; ADR-003 React + Vite Frontend; ADR-004 Express API + Separate Worker; ADR-005 Neon PostgreSQL;
ADR-006 Prisma + pgvector; ADR-007 BullMQ + Redis; ADR-008 Cloudflare R2; **ADR-010 Application-Owned
Authentication (supersedes the earlier Clerk plan; Q21)**; ADR-011 Vercel AI SDK; ADR-012 LangGraph for
Research; ADR-013 Langfuse; ADR-014 OpenTelemetry; ADR-015 Sentry; ADR-016 Pino; ADR-017 Grafana Strategy;
ADR-018 Deployment Architecture; ADR-019 AI Data Privacy and Retention.

> Note: this suggested list is illustrative and its numbering may differ from the authoritative index in
> [`README.md`](./README.md); recorded ADRs and that index take precedence.

Each ADR documents Context, Problem, Options, Decision, Trade-offs, Consequences, Revisit conditions.

---

# 31. Rules for AI Development Harnesses

Before implementation: inspect the repo; read `AGENTS.md`; read the product overview and the active
feature spec; read relevant ADRs; inspect dependencies/scripts; check current official docs for unfamiliar
or version-sensitive APIs; propose changes when implementation conflicts with this baseline.

- **Do not introduce duplicate tools** for an existing responsibility.
- **Do not hardcode provider details** (model IDs, dimensions, endpoints, credentials).
- **Respect service boundaries** (browser never holds server secrets; API doesn't block on long
  processing; workers validate payloads; AI never makes authorization decisions; retrieved content never
  overrides instructions; cross-workspace access always checked server-side).
- **Dependency management:** maintained stable releases; check peers/licences/advisories; intentional
  lockfile changes; no untested major upgrades.
- **Verification:** every implementation passes lint, typecheck, unit/integration/API/E2E tests, build,
  migration validation, security checks, and AI eval checks where applicable.
- **Approval:** no paid services/production resources/accounts without approval; no silent architecture
  changes; no Kubernetes/Kafka/microservices/new DB/new AI framework without a documented proposal.

---

# 32. Final Technical Direction

Begin as a TypeScript modular monolith: React + Vite frontend, Express API, separate BullMQ worker, Neon
PostgreSQL + pgvector, Railway Redis, Cloudflare R2, application-owned authentication (Q21), Vercel AI SDK,
LangGraph for research orchestration, Langfuse, Pino, OpenTelemetry, Sentry, Grafana ecosystem as needs
justify, PostHog, GitHub Actions, and Vercel + Railway deployment.

**Guiding principle: build a reliable, observable, secure knowledge platform first. Introduce advanced
infrastructure and agent orchestration only when a real product or operational requirement justifies the
complexity.**
