# MTG Deck Builder

A Magic: The Gathering deck builder / collection tracker, built as an end-to-end
DevOps showcase: Docker, Kubernetes (k3s), Terraform, Ansible, GitHub Actions,
ArgoCD (GitOps), RabbitMQ + Kafka, and a Prometheus/Grafana/OpenTelemetry
observability stack — running for $0 on Oracle Cloud's Always Free tier.

Full system design: `docs/architecture.md`.

## Status as of 2026-08-13

Full detail: `docs/tech-stack.md` (kept current — check it before this
section if they disagree).

Build phases completed:
- ✅ Phase 1 — Next.js app, Discord OAuth (better-auth), deck CRUD, card search
- ✅ Phase 2 — RabbitMQ worker: price sync (Scryfall → `price_history`), deck export, legality checks
- ✅ Phase 3 — Kafka (Redpanda) domain event stream (`card.added`/`card.removed`/`price.changed`) + `analytics-consumer` app building a trending-cards read model, surfaced on `/trending`
- ✅ Phase 4 (Dockerize + CI) — Dockerfiles for web/worker/analytics-consumer (arm64), `.github/workflows/ci.yml` (lint/test/build, then per-service Docker build + Trivy scan + GHCR push on `main`). Exercised for real on the `629fe12` push to `main`: all jobs (lint/test/build/docker matrix incl. Trivy + GHCR push) passed in CI.
- 🟡 Phase 5 (Terraform + Ansible) — code complete: OCI networking (VCN/subnet/IGW/route table/security list) is live and applied; Ansible roles (`docker`, `firewall`, `k3s`) pass lint/syntax-check. **Blocked**: the `oci_core_instance` (Ampere A1 Flex) has hit "Out of host capacity" in all 3 Chicago ADs, at both full (4 OCPU/24GB) and reduced (1 OCPU/6GB) size, still as of 2026-08-13. A session-only cron retries `terraform apply` every 20 min until OCI has room — **this dies whenever the Claude Code session ends and does not survive a restart**, so re-arm it at the start of any new session working on this project (check first with whatever the current session's cron/loop listing tool is; don't assume last session's retry is still running).
- ✅ Phase 6 (k8s manifests, commit `b635eca`) — Kustomize base + prod overlay for postgres/rabbitmq/kafka(Strimzi)/web/worker/analytics-consumer + ingress/cert-manager ClusterIssuer + ArgoCD Application, validated with `kustomize build`. **Committed locally but not yet pushed to origin/main** — push manually (auth isn't set up for non-interactive `git push` in this environment).

RabbitMQ and Kafka are deliberately kept separate: `worker` only publishes to
Kafka (never consumes), `analytics-consumer` never touches RabbitMQ. See
`docs/architecture.md` for the full rationale.

## Not started yet

- Applying `infra/k8s` manifests to a real cluster / ArgoCD bootstrap — waiting on the VM existing.
- Prometheus/Grafana/OTel/Jaeger observability stack.
- DuckDNS subdomain — waiting on the VM's reserved public IP being attached.
- Architecture doc diagram + cost breakdown are still a placeholder, to be
  filled in during the "polish phase" once deployed.

## Likely next step

Once the OCI capacity retry lands a VM: run the Ansible playbook against it
(`infra/ansible/site.yml`), then `kubectl apply`/bootstrap ArgoCD from
`infra/k8s/argocd/application.yaml` so it takes over deploying everything
else, then observability. Push the pending Phase 6 commit whenever
convenient — it doesn't need to wait on the VM.
