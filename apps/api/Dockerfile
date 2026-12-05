# syntax=docker/dockerfile:1

# ---- Build stage ----
FROM node:22-alpine AS build
RUN corepack enable
WORKDIR /repo

# Install workspace dependencies using the lockfile.
COPY pnpm-lock.yaml pnpm-workspace.yaml package.json ./
COPY apps/api/package.json apps/api/package.json
COPY packages/observability/package.json packages/observability/package.json
COPY packages/validation/package.json packages/validation/package.json
RUN pnpm install --frozen-lockfile --filter @mindflow/api... 

# Copy sources and build.
COPY tsconfig.base.json ./
COPY packages ./packages
COPY apps/api ./apps/api
RUN pnpm --filter @mindflow/api... build

# ---- Runtime stage ----
FROM node:22-alpine AS runtime
RUN corepack enable
ENV NODE_ENV=production
WORKDIR /repo
RUN addgroup -S app && adduser -S app -G app

COPY --from=build /repo/node_modules ./node_modules
COPY --from=build /repo/package.json ./package.json
COPY --from=build /repo/pnpm-workspace.yaml ./pnpm-workspace.yaml
COPY --from=build /repo/packages ./packages
COPY --from=build /repo/apps/api ./apps/api

USER app
EXPOSE 4000
CMD ["node", "apps/api/dist/server.js"]
