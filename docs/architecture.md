# Architecture

> Status: work in progress — this document is filled in as each build phase lands, and finalized (with diagram + cost breakdown) in the polish phase.

## Why this project exists

A Magic: The Gathering deck builder / collection tracker, built to demonstrate a real end-to-end DevOps pipeline: containerization, Kubernetes, infrastructure-as-code, config management, GitOps CI/CD, dual message brokers used for distinct purposes, and observability — running entirely on free infrastructure.

## Services

| Service | Role |
|---|---|
| `web` | Next.js UI + API routes (BFF pattern). Postgres via Prisma. Discord OAuth via better-auth. Publishes RabbitMQ task messages and Kafka domain events. |
| `worker` | RabbitMQ consumer — price sync (Scryfall → `price_history`, emits `price.changed` to Kafka), deck export, deck legality checks. |
| `analytics-consumer` | Kafka consumer — aggregates domain events into a `analytics_trending_cards` read model. |

## Why two message brokers

- **RabbitMQ** — imperative "do this task once" work queue. A single consumer processes and acknowledges a command (e.g. "sync this card's price").
- **Kafka** (via Strimzi, KRaft mode, single broker) — a durable, replayable "this happened" event log, consumed independently by the analytics read-model builder.

The two are never crossed: `worker` only publishes to Kafka (it doesn't consume from it), and `analytics-consumer` never touches RabbitMQ.

## Infrastructure

- **Hosting**: Oracle Cloud Always Free tier ARM VM running k3s.
- **IaC**: Terraform provisions the VM and networking.
- **Config management**: Ansible bootstraps the VM (Docker, k3s, firewall).
- **CI**: GitHub Actions — lint/test/build/scan (Trivy)/push to GHCR.
- **CD**: ArgoCD — GitOps, pull-based. CI never holds cluster credentials; it only bumps image tags in-repo, which ArgoCD picks up.
- **Observability**: Prometheus + Grafana (metrics), OpenTelemetry + Jaeger (tracing across the full `web` → RabbitMQ → `worker` → Kafka → `analytics-consumer` path).

## Cost

Target: $0/month. Details filled in once deployed (Oracle Always Free tier, GHCR free public packages, GitHub Actions free on public repos, DuckDNS free subdomain).
