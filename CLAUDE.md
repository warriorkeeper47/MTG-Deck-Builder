# MTG Deck Builder

A Magic: The Gathering deck builder / collection tracker, built as an end-to-end
DevOps showcase: Docker, Kubernetes (k3s), Terraform, Ansible, GitHub Actions,
ArgoCD (GitOps), RabbitMQ + Kafka, and a Prometheus/Grafana/OpenTelemetry
observability stack — running for $0 on Oracle Cloud's Always Free tier.

Full system design: `docs/architecture.md`.

## Status as of 2026-08-12

Full detail: `docs/tech-stack.md` (kept current — check it before this
section if they disagree).

Build phases completed:
- ✅ Phase 1 — Next.js app, Discord OAuth (better-auth), deck CRUD, card search
- ✅ Phase 2 — RabbitMQ worker: price sync (Scryfall → `price_history`), deck export, legality checks
- ✅ Phase 3 — Kafka (Redpanda) domain event stream (`card.added`/`card.removed`/`price.changed`) + `analytics-consumer` app building a trending-cards read model, surfaced on `/trending`
- 🟡 Phase 4 (Dockerize + CI) — code complete: Dockerfiles for web/worker/analytics-consumer (arm64, smoke-tested locally), `.github/workflows/ci.yml` (lint/test/build, then per-service Docker build + Trivy scan + GHCR push on `main`). Not yet exercised by a real push to GitHub.
- 🟡 Phase 5 (Terraform + Ansible) — code complete: OCI networking (VCN/subnet/IGW/route table/security list) is live and applied; Ansible roles (`docker`, `firewall`, `k3s`) pass lint/syntax-check. **Blocked**: the `oci_core_instance` (Ampere A1 Flex) has hit "Out of host capacity" in all 3 Chicago ADs, at both full (4 OCPU/24GB) and reduced (1 OCPU/6GB) size. A session-only cron retries `terraform apply` every 30 min until OCI has room (see chat history / re-arm with `/loop 30m ...` if it's not currently running).

RabbitMQ and Kafka are deliberately kept separate: `worker` only publishes to
Kafka (never consumes), `analytics-consumer` never touches RabbitMQ. See
`docs/architecture.md` for the full rationale.

## Not started yet

- `infra/k8s` manifests, ArgoCD wiring — waiting on the VM existing.
- Prometheus/Grafana/OTel/Jaeger observability stack.
- DuckDNS subdomain — waiting on the VM's reserved public IP being attached.
- Architecture doc diagram + cost breakdown are still a placeholder, to be
  filled in during the "polish phase" once deployed.

## Likely next step

Once the OCI capacity retry lands a VM: run the Ansible playbook against it
(`infra/ansible/site.yml`), then write `infra/k8s` manifests per service and
wire up ArgoCD. In parallel, the CI workflow can be validated any time by
pushing to `main` or opening a PR — doesn't need to wait on the VM.
