# syntax=docker/dockerfile:1
FROM node:24-alpine AS base
RUN apk add --no-cache libc6-compat
ENV PNPM_HOME="/pnpm"
ENV PATH="$PNPM_HOME:$PATH"
RUN corepack enable

FROM base AS build
WORKDIR /repo
COPY package.json pnpm-lock.yaml pnpm-workspace.yaml ./
COPY apps/web/package.json apps/web/package.json
COPY apps/worker/package.json apps/worker/package.json
COPY apps/analytics-consumer/package.json apps/analytics-consumer/package.json
COPY packages/db/package.json packages/db/package.json
COPY packages/events/package.json packages/events/package.json
COPY packages/queue/package.json packages/queue/package.json
COPY packages/scryfall-client/package.json packages/scryfall-client/package.json
RUN pnpm install --frozen-lockfile
COPY . .
RUN pnpm --filter @mtg/db generate
# --legacy: pnpm 10+'s default deploy mode requires inject-workspace-packages
# to be set, which isn't reliably picked up via .npmrc in this repo. Legacy
# mode (symlinked virtual store) is verified to correctly carry over the
# gitignored, build-time-generated Prisma client.
RUN pnpm --filter @mtg/analytics-consumer deploy --prod --legacy /repo/out/analytics-consumer

FROM node:24-alpine AS runtime
RUN apk add --no-cache libc6-compat
ENV NODE_ENV=production
WORKDIR /app
COPY --from=build /repo/out/analytics-consumer .
USER node
CMD ["node_modules/.bin/tsx", "src/index.ts"]
