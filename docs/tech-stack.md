# Tech stack summary

Personal reference for everything running or planned for MTG Deck Builder.
Status as of 2026-08-13.

## Application

| Tech | Role |
|---|---|
| **Next.js** (`apps/web`) | UI + API routes, BFF pattern |
| **TypeScript** | Used throughout the monorepo |
| **pnpm workspaces** | Monorepo tooling (`apps/*`, `packages/*`) |
| **Prisma** (`packages/db`) | ORM / schema / migrations against Postgres |
| **PostgreSQL 17** | Primary datastore (users, decks, cards, price history) |
| **better-auth** | Auth library, Discord OAuth provider |
| **RabbitMQ** | Task queue -- imperative "do this once" work: price sync, deck export, legality checks |
| **Kafka** (Strimzi in prod, Redpanda locally) | Domain event log -- `card.added` / `card.removed` / `price.changed`, replayable, decoupled from RabbitMQ |
| `apps/worker` | RabbitMQ consumer: Scryfall price sync -> `price_history`, also emits `price.changed` to Kafka |
| `apps/analytics-consumer` | Kafka consumer: builds an `analytics_trending_cards` read model, surfaced on `/trending` |
| **Scryfall API** | External source of MTG card data/prices |

Why two brokers instead of one: RabbitMQ is for commands that get processed
and acknowledged once; Kafka is for an append-only "this happened" event
log that other services (currently just analytics-consumer) can consume
independently and replay. `worker` only publishes to Kafka, never consumes
from it; `analytics-consumer` never touches RabbitMQ.

### Local dev (docker-compose.yml)

Postgres, Adminer (DB admin UI), RabbitMQ (+ management UI), Redpanda
(Kafka-API-compatible, single-node dev container), Redpanda Console (topic
browser).

## Infrastructure (the DevOps-showcase layer)

**Hosting target:** Oracle Cloud Infrastructure (OCI), Always Free tier,
region `us-chicago-1`, running **k3s** (lightweight Kubernetes) on a single
**Ampere A1 Flex** VM (ARM, 4 OCPU / 24GB RAM -- the max free allocation).

| Layer | Tool | Status |
|---|---|---|
| IaC (VM + networking) | **Terraform** (`oracle/oci` provider) | Code complete, networking live, compute instance blocked on OCI capacity (see below) |
| Config management (bootstrap the VM: Docker, k3s, firewall) | **Ansible** | Code complete, verified as far as possible without a live VM (see below) -- not yet run against a real host |
| Container orchestration | **k3s** | Not started -- depends on the VM existing and Ansible running against it |
| App manifests | **Kustomize** (base + prod overlay, `infra/k8s/`) | Code complete (commit `b635eca`): postgres/rabbitmq/kafka(Strimzi)/web/worker/analytics-consumer + ingress/cert-manager/ArgoCD Application, validated with `kustomize build` -- not yet applied to a real cluster |
| CI (lint/test/build/scan/push) | **GitHub Actions** + **Trivy** (image scanning) + **GHCR** (image registry) | Verified for real: pushing `629fe12` to `main` ran lint/test/build plus the docker matrix (build + Trivy scan + GHCR push) for all three services, all green |
| CD | **ArgoCD** (GitOps, pull-based -- CI never holds cluster credentials) | Manifest written (`infra/k8s/argocd/application.yaml`), not yet applied -- waiting on a cluster to bootstrap ArgoCD into |
| Metrics | **Prometheus** + **Grafana** | Not started |
| Tracing | **OpenTelemetry** + **Jaeger** (across `web` -> RabbitMQ -> `worker` -> Kafka -> `analytics-consumer`) | Not started |
| DNS | **DuckDNS** (free subdomain, pointed at the VM's reserved public IP) | Not started -- waiting on the VM |

### What's actually live in Oracle Cloud right now

Created via `terraform apply` in `infra/terraform/`:
- VCN (`10.0.0.0/16`)
- Public subnet (`10.0.1.0/24`)
- Internet Gateway
- Route table (default route -> IGW)
- Security list -- SSH (22) and the k3s API (6443) restricted to my own IP;
  HTTP/HTTPS (80/443) open; ICMP path-MTU rules

**Not yet live:** the compute instance and its reserved public IP. OCI
returned "Out of host capacity" for Ampere A1 Flex in all three of Chicago's
availability domains, at both the full (4 OCPU/24GB) and a reduced (1
OCPU/6GB) size -- a known, common Always Free capacity shortage, not a bug
in the Terraform code. Still unresolved as of 2026-08-13. A background retry
loop (`terraform apply` every 20 minutes) is set up via Claude Code's
session-scoped cron each time work resumes on this project -- it does not
persist across sessions, so it needs re-arming at the start of each new
session rather than assumed still-running. (One observed side effect of a
loop dying mid-`apply`: a stale `.terraform.tfstate.lock.info` in
`infra/terraform/`, which turned out harmless -- a plain `terraform plan`
cleared it automatically since the underlying OS lock had already released.)

### Ansible (`infra/ansible/`)

Three roles -- `docker` (Docker CE, arm64, operator convenience; k3s itself
doesn't need it), `firewall` (`ufw`: 22/80/443/6443, plus a pre-emptive
`DEFAULT_FORWARD_POLICY=ACCEPT` fix for a known ufw-vs-CNI-bridge gotcha),
`k3s` (single-node install, version-pinned, bundled Traefik + ServiceLB
disabled in favor of a self-managed ingress-nginx + cert-manager in a later
phase). Verified locally: `--syntax-check` and `ansible-lint` both pass
clean (production profile); the `docker` role's package-install logic was
smoke-tested for real against an `ubuntu:24.04` container running under
arm64 emulation -- apt repo setup and all 5 Docker packages installed
successfully, only failing (as expected/documented) at "enable and start
Docker" since a plain container has no systemd. `firewall` and `k3s` have
no realistic pre-VM functional test (no netfilter stack / no systemd in a
container) -- lint + syntax-check is the honest ceiling until the real VM
exists.

One real environment gotcha found and fixed: this repo lives on a
Windows-mounted drive under WSL (`/mnt/c/...`), which Ansible sees as
"world writable" and silently ignores the local `ansible.cfg` for unless
`ANSIBLE_CONFIG` is set explicitly -- documented prominently in
`infra/ansible/README.md` so it doesn't become a silent trap (host-key
bypass config not actually applying) when the real run happens.

### Local machine setup

- `~/.oci/config` + `~/.oci/oci_api_key.pem` -- API signing key for
  Terraform to authenticate against the `laurynmwinter` OCI tenancy
- `~/.ssh/mtg_deck_builder` (+ `.pub`) -- SSH keypair for logging into the
  VM once it exists
- Terraform installed locally at `~/.local/bin/terraform` (no sudo needed
  in this environment)
- Docker Desktop, WSL-integrated -- used to build/smoke-test the CI
  Dockerfiles and the Ansible `docker` role, both under `linux/arm64`
  emulation via buildx/qemu (this machine is x86_64; the real target is
  ARM)
- Ansible installed in a venv at `~/.venvs/ansible` (`ansible-core`,
  `ansible-lint`, `community.general` collection) -- pip refuses a
  system-wide install on this machine (PEP 668 externally-managed
  environment), so it's isolated in a venv rather than using
  `--break-system-packages`

## Cost

Target: $0/month -- Oracle Always Free tier, GHCR free public packages,
GitHub Actions free tier (public repo), DuckDNS free subdomain.
