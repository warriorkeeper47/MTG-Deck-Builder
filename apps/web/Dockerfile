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

# Build-time-only placeholders so betterAuth()/env access at module scope
# doesn't crash the build. Real values are injected at deploy time via a
# k8s Secret, never baked into the image.
ENV DATABASE_URL="postgresql://user:pass@localhost:5432/db" \
    BETTER_AUTH_SECRET="ci-build-placeholder-not-a-real-secret" \
    BETTER_AUTH_URL="http://localhost:3000" \
    NEXT_PUBLIC_BETTER_AUTH_URL="http://localhost:3000" \
    DISCORD_CLIENT_ID="ci-placeholder" \
    DISCORD_CLIENT_SECRET="ci-placeholder"

RUN pnpm --filter @mtg/web build

FROM node:24-alpine AS runtime
RUN apk add --no-cache libc6-compat
ENV NODE_ENV=production
WORKDIR /app

COPY --from=build /repo/apps/web/public ./apps/web/public
COPY --from=build /repo/apps/web/.next/standalone ./
COPY --from=build /repo/apps/web/.next/static ./apps/web/.next/static

USER node
EXPOSE 3000
ENV PORT=3000
CMD ["node", "apps/web/server.js"]
