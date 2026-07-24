# MTG Deck Builder

A Magic: The Gathering deck builder and collection tracker, built as an end-to-end DevOps showcase: Docker, Kubernetes (k3s), Terraform, Ansible, GitHub Actions, ArgoCD (GitOps), RabbitMQ + Kafka, and a Prometheus/Grafana/OpenTelemetry observability stack — running for $0 on Oracle Cloud's Always Free tier.

See [`docs/architecture.md`](docs/architecture.md) for the full system design.

## Status

Work in progress — see open issues/project board for current build phase.

## Local development

```bash
pnpm install
docker compose up -d   # Postgres, RabbitMQ, Redpanda
pnpm dev
```
