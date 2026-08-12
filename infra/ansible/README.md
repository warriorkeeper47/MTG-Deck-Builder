# Ansible: VM bootstrap

Bootstraps the Oracle Cloud VM provisioned by `infra/terraform/`: installs
Docker (operator convenience -- k3s does not depend on it), locks down the
OS firewall with `ufw`, and installs a single-node k3s server with its
bundled Traefik ingress and ServiceLB disabled (a self-managed ingress-nginx
+ cert-manager come in a later phase, per `infra/k8s/base/ingress/` and
`.../cert-manager/`).

## Prerequisites

```bash
pip install --user ansible-core ansible-lint
ansible-galaxy collection install -r requirements.yml
```

`inventory/hosts.ini` is generated automatically by Terraform once the
compute instance + reserved public IP exist (`infra/terraform/inventory.tf`)
-- don't hand-edit it, and don't create it manually; if it's missing,
`terraform apply` in `infra/terraform/` hasn't succeeded yet.

## Running

**If this repo lives on a Windows-mounted drive under WSL** (e.g.
`/mnt/c/...`), Ansible silently ignores a cwd-relative `ansible.cfg` --
WSL reports `/mnt/c/...` paths as "world writable" (NTFS doesn't map Unix
permissions cleanly), which trips Ansible's world-writable-config-dir
safeguard. Confirmed via `ansible-config dump` in this repo: without an
explicit `ANSIBLE_CONFIG`, `CONFIG_FILE()` comes back `None` and the
`host_key_checking`/inventory/roles-path settings below silently don't
apply. **Always set `ANSIBLE_CONFIG` explicitly** to work around this:

```bash
cd infra/ansible
export ANSIBLE_CONFIG=./ansible.cfg
ansible-playbook site.yml --check   # dry run first
ansible-playbook site.yml
```

(If you're running from a native Linux filesystem path instead, the
cwd-relative `ansible.cfg` is picked up automatically and this isn't
needed -- but setting it explicitly is harmless either way.)

SSH host-key checking is disabled in `ansible.cfg`
(`UserKnownHostsFile=/dev/null`) deliberately: the VM's reserved public IP
survives every `terraform apply`/`destroy` cycle, but the host key doesn't
-- each rebuild is a new box at the same address. This is appropriate for a
solo $0 hobby VM; be aware it fully bypasses host-key verification.

## Verification

**Without a live VM** (syntax/logic only):

```bash
ansible-playbook site.yml --syntax-check
ansible-lint .
```

The `docker` role's package/repo install logic can be smoke-tested against
a plain container:

```bash
docker run -d --name ansible-test ubuntu:24.04 sleep infinity
echo "ansible_test ansible_connection=docker ansible_user=root" > /tmp/test-inventory.ini
ansible-playbook -i /tmp/test-inventory.ini --limit ansible_test \
  -e "hosts=all" site.yml --tags docker  # or a role-only test playbook
docker rm -f ansible-test
```

This validates the apt-repo/package-install task logic (not real ARM
execution -- the Docker Desktop host here is x86_64). The `docker` role's
`systemd_service` task is expected to no-op or fail in a plain container
(no systemd PID 1) -- that's a limitation of this test harness, not a role
bug.

`firewall` (needs a real netfilter stack) and `k3s` (needs real systemd and
is not realistically testable via systemd-in-Docker, especially nested
under WSL2) don't have a meaningful pre-VM functional test beyond
`--syntax-check` and `ansible-lint`. This is a known, accepted gap -- not
silently skipped.

**Once the real VM exists:**

```bash
ansible-playbook site.yml --check    # docker/firewall fully dry-run;
                                      # k3s's script task only "would connect"
ansible-playbook site.yml            # real run
ansible-playbook site.yml            # run again -- should show changed=0
                                      # (modulo the k3s task's approximate
                                      # changed_when)
```

Then manually confirm on the box:

```bash
ssh ubuntu@<instance_public_ip> 'sudo systemctl status k3s'
ssh ubuntu@<instance_public_ip> 'sudo k3s kubectl get nodes'
ssh ubuntu@<instance_public_ip> 'sudo ufw status verbose'
ssh ubuntu@<instance_public_ip> 'docker run --rm hello-world'
```
