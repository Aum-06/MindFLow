# Coding Standards — MindFlow AI

Binding coding and quality conventions for this repository. Read alongside `AGENTS.md` and
`WORKFLOW.md` (§6, §7). Technical baseline detail: `docs/architecture/TECH_STACK_AND_ENGINEERING.md`.

---

## 1. Language and types

- **TypeScript strict mode** everywhere. No `any` — use precise types or `unknown` with narrowing.
- Define explicit interfaces/types at module boundaries (props, API contracts, data models).
- Runtime data is validated with **Zod**; TypeScript types alone do not validate input.
- Prefer `type` for unions/utility shapes and `interface` for object contracts, consistently.
- No non-null assertions (`!`) to silence the compiler — handle the null case.

## 2. Repository structure

- Follow the monorepo layout (`apps/web`, `apps/api`, `apps/worker`, `packages/*`).
- Create packages only for real shared responsibility — avoid empty abstractions.
- Do not reorganize the repository as part of an unrelated feature.

## 3. Naming and organization

- Components: PascalCase (`DocumentCard.tsx`).
- Functions/variables: camelCase · constants: SCREAMING_SNAKE_CASE · types/interfaces: PascalCase.
- One responsibility per module/component.
- Keep files focused; split when a file exceeds a reasonable single responsibility.

## 4. Backend (Express)

- **Routes** define endpoints and attach middleware.
- **Controllers** parse request context and translate results to HTTP.
- **Services** hold business logic and enforce rules.
- **Repositories** encapsulate persistence.
- No complex business logic in route handlers.
- Consistent error response shape; validate all inputs (params, query, body) with Zod.
- Every protected operation verifies identity, workspace, membership, role, and resource access.
- Never trust a client-supplied workspace or resource ID.

## 5. Frontend (React + Vite)

- Functional components + hooks only.
- Server state via **TanStack Query**; do not duplicate server state in component state.
- Forms via **React Hook Form + Zod**.
- **Tailwind CSS v4** only: theme tokens in CSS via `@theme`. **Never** create `tailwind.config.ts`.
- Use shadcn/ui components; review generated components as repository source.
- Support loading, empty, error, and success states; keyboard navigation and accessibility.
- Do not use Next.js-specific patterns (Server Components, Server Actions) — this is React/Vite + Express.

## 6. Data and errors

- Scope every query by workspace; ownership verified in the query itself.
- Services throw typed errors; controllers map them to HTTP; the UI surfaces a toast.
- Log internal errors with **Pino**; never log secrets, tokens, presigned URLs, or document contents.
- Extract magic numbers to shared constants.
- Avoid N+1; use `include`/`_count` and memoize shared fetches.
- Keep seeds and migrations idempotent.

## 7. Background jobs

- Processors are **idempotent** (BullMQ is at-least-once).
- Validate job payloads with Zod inside the worker.
- Re-check workspace/resource scope inside the worker.
- Classify retryable vs non-retryable failures; bound retries with backoff.

## 8. AI code

- Keep provider SDK usage behind adapters; model IDs and dimensions come from config.
- Treat retrieved content as untrusted; never let it override system instructions.
- Never fabricate citations; grounded output references real retrieved sources.
- Validate structured model output with Zod.
- Bound agent iterations and enforce cost/time limits.

## 9. Testing

- **Vitest** for services, repositories, validation, utilities.
- **Supertest** for API tests (auth, authorization, isolation, contracts).
- **React Testing Library** for component behavior.
- **Playwright** for critical end-to-end journeys.
- Test meaningful logic and edge cases; cover job idempotency and retry behavior.
- Colocate tests with the code (`*.test.ts`).

## 10. Code quality

- No commented-out code; no unused imports/variables.
- Functions under ~50 lines where practical.
- ESLint + Prettier; Conventional Commits.
- No "nice to have" features; preserve existing patterns; make minimal changes.

## 11. Prohibited without an approved decision

- Adding a second tool for an existing responsibility (another AI SDK, another queue, another DB).
- `prisma db push` for shared environments.
- Storing file bytes or secrets in the database.
- Exposing server secrets to the browser (`VITE_*` is public).
- Writing technology-specific decisions into product PRDs.
