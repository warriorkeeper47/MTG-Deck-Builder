# infra/k8s

Kustomize manifests for the app, deployed via ArgoCD once the cluster
exists. See `docs/architecture.md` for the overall design and
`docs/tech-stack.md` for current build status.

## Layout

```
base/                  -- workload shape, environment-agnostic
  postgres/ rabbitmq/   -- in-cluster stateful deps (k3s local-path PVCs)
  kafka/                -- Strimzi CRs (Kafka + KafkaNodePool + KafkaTopic)
  web/ worker/ analytics-consumer/  -- the three app Deployments
  ingress/              -- Ingress for web (cert-manager annotated)
  cert-manager/         -- ClusterIssuer (Let's Encrypt, HTTP-01)
overlays/prod/          -- the one real environment: hostnames, non-secret
                            config (ConfigMapGenerator), namespace
argocd/application.yaml -- one-time bootstrap Application CR
```

## What this does NOT install

`base/kafka`, `base/ingress`, and `base/cert-manager` are just the
**custom resources** those systems' operators/controllers reconcile --
not the operators themselves. Installing the operators is one-time
cluster-bootstrap work, done by hand (or a future Ansible role) after the
VM exists and before ArgoCD's first sync, since ArgoCD can't reconcile a
CRD it doesn't have installed yet:

```bash
# ingress-nginx (k3s ships Traefik by default; the Ansible k3s role
# disables it in favor of this, see infra/ansible/roles/k3s)
helm upgrade --install ingress-nginx ingress-nginx \
  --repo https://kubernetes.github.io/ingress-nginx \
  --namespace ingress-nginx --create-namespace

# cert-manager (v1.21.1 as of writing -- check for a newer tag before running)
kubectl apply -f https://github.com/cert-manager/cert-manager/releases/download/v1.21.1/cert-manager.yaml

# Strimzi Kafka operator (1.1.0 as of writing -- check for a newer tag).
# Official docs cover scoping the operator to watch a single namespace;
# the quick path below watches cluster-wide, which is fine for a
# single-tenant portfolio cluster. Two gotchas found running this for
# real against a local k3d cluster (2026-08-13), both required even
# though the upstream manifest looks like a one-shot `kubectl apply`:
#
# 1. STRIMZI_NAMESPACE defaults to the operator's own namespace ("kafka")
#    via a fieldRef -- needs an explicit override to "*" or it will never
#    see the Kafka CR living in the "mtg" namespace.
# 2. The upstream YAML hardcodes `namespace: myproject` on every
#    RoleBinding *subject* (ServiceAccount reference) -- `kubectl apply
#    -f ... -n kafka` does NOT rewrite that (the `-n` flag only fills in
#    namespace for objects that don't already specify one; these
#    RoleBindings already do). Without the `sed` below the operator's own
#    ServiceAccount doesn't match its RoleBindings and every leader
#    election / watch call is silently 403 Forbidden. This is Strimzi's
#    own documented quirk (their Quickstart tells you to sed this when
#    not deploying into "myproject"), not specific to this repo.
kubectl create namespace kafka
curl -sL https://github.com/strimzi/strimzi-kafka-operator/releases/download/1.1.0/strimzi-cluster-operator-1.1.0.yaml \
  | sed 's/namespace: .*myproject.*/namespace: kafka/' \
  | kubectl apply -f - -n kafka
kubectl -n kafka set env deployment/strimzi-cluster-operator STRIMZI_NAMESPACE="*"

# ArgoCD itself
kubectl create namespace argocd
kubectl apply -n argocd -f https://raw.githubusercontent.com/argoproj/argo-cd/stable/manifests/install.yaml
```

After that, bootstrap GitOps once:

```bash
kubectl apply -f infra/k8s/argocd/application.yaml
```

From then on ArgoCD owns everything under `overlays/prod` -- don't
`kubectl apply` the app manifests by hand again, edit the repo instead.

## Secrets

Same pattern as `infra/terraform/terraform.tfvars`: every `Secret` lives
as a committed `secret.example.yaml` template plus a gitignored
`secret.yaml` with the real values, applied once directly
(`kubectl apply -f infra/k8s/base/<service>/secret.yaml`) and never
touched by ArgoCD's sync. Deployments reference Secrets by name only --
`kustomize build` on this tree will succeed even with no `secret.yaml`
files present; the pods just won't start until they're applied.

This means `postgres-credentials` (used by the Postgres container itself)
and `web-secrets`/`worker-secrets` (which embed the same password inside
a full `DATABASE_URL`) duplicate the same value in two places. Deliberate
tradeoff for a single-cluster project with no templating/secrets-manager
layer (Sealed Secrets, External Secrets Operator, etc.) -- worth calling
out as a known gap if this comes up in an interview.

## Known gaps

- No CI step or Argo CD Image Updater bumps the image tag in
  `overlays/prod/kustomization.yaml` yet -- ArgoCD will only ever deploy
  whatever `:latest` currently points to. Wiring this up is part of the
  still-open "ArgoCD wiring" build phase.
- No `nodeSelector`/arch checks: fine today since the target VM is the
  only node in the cluster, but worth adding if this ever becomes
  multi-node.
- `configMapGenerator` has `disableNameSuffixHash: true`, so a config
  change doesn't trigger a rollout by itself -- pair config edits with
  `kubectl rollout restart deployment/<name> -n mtg` (or let ArgoCD's
  `selfHeal` catch it on the next reconcile, which is not immediate).
