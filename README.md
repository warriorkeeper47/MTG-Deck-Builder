# MTG Deck Builder

A Magic: The Gathering deck builder and collection tracker, built as an end-to-end DevOps showcase: Docker, Kubernetes (k3s), Terraform, Ansible, GitHub Actions, ArgoCD (GitOps), RabbitMQ + Kafka, and a Prometheus/Grafana/OpenTelemetry observability stack — running for $0 on Oracle Cloud's Always Free tier.

See [`docs/architecture.md`](docs/architecture.md) for the full system design.

## Status

Work in progress — see open issues/project board for current build phase.

## Local development

1. Install dependencies:
   ```bash
   pnpm install
   ```
2. Start backing services (currently just Postgres — RabbitMQ and Redpanda are added in later phases):
   ```bash
   docker compose up -d
   ```
3. Copy env files and fill in real values:
   ```bash
   cp .env.example apps/web/.env.local   # already present locally with a dev secret + Postgres URL
   cp .env.example packages/db/.env      # only needs DATABASE_URL
   ```
   Login uses Discord OAuth via better-auth. Create an app at the
   [Discord Developer Portal](https://discord.com/developers/applications), add an OAuth2 redirect
   of `http://localhost:3000/api/auth/callback/discord`, and put the client ID/secret into
   `apps/web/.env.local`.
4. Apply the database schema:
   ```bash
   pnpm db:migrate
   ```
5. Run the app:
   ```bash
   pnpm dev
   ```
