# Terraform: OCI Always Free VM + networking

Provisions a single Oracle Cloud (OCI) Always Free Ampere A1 Flex VM (ARM,
4 OCPU / 24GB by default) plus its networking (VCN, public subnet, internet
gateway, route table, security list, and a reserved public IP), for k3s to
run on. Software bootstrap (Docker, k3s, firewall) is Ansible's job, not
Terraform's -- this module only provisions the box and the network path to
it, then writes an Ansible inventory pointing at the result.

## Prerequisites

### 1. OCI account

Sign up at [oracle.com/cloud/free](https://www.oracle.com/cloud/free/) for
an Always Free tier account. A credit card is required for identity
verification but Always Free resources are genuinely not charged.

**Pick your home region carefully -- it cannot be changed later.** Ampere A1
capacity is sometimes unavailable in busy regions; if `terraform apply`
fails with "out of host capacity," see the gotchas section below.

### 2. Compartment OCID

Simplest option: use your tenancy's root compartment. Console -> profile
icon (top right) -> your tenancy name -> copy the **OCID** shown there. This
becomes `compartment_id` in your `terraform.tfvars`. (A dedicated
sub-compartment also works if you'd rather not use the root one -- Identity
-> Compartments -> Create Compartment.)

### 3. API signing key pair for Terraform auth

This is separate from your console login and is what lets Terraform's `oci`
provider authenticate.

- Console -> profile icon -> **My profile** -> **API keys** (left sidebar)
  -> **Add API key**.
- Choose "Generate API key pair," download the private key, and click
  **Add**.
- OCI shows a **Configuration File Preview** with your `user` OCID,
  `fingerprint`, `tenancy` OCID, and `region` -- copy the whole thing.
- Create `~/.oci/config` with that content, e.g.:

  ```ini
  [DEFAULT]
  user=ocid1.user.oc1..aaaaaaaa...
  fingerprint=aa:bb:cc:...
  tenancy=ocid1.tenancy.oc1..aaaaaaaa...
  region=us-ashburn-1
  key_file=~/.oci/oci_api_key.pem
  ```

- Move the downloaded private key to the path referenced by `key_file`
  (e.g. `~/.oci/oci_api_key.pem`) and lock down permissions:

  ```bash
  mkdir -p ~/.oci && chmod 700 ~/.oci
  mv ~/Downloads/<downloaded-key>.pem ~/.oci/oci_api_key.pem
  chmod 600 ~/.oci/oci_api_key.pem ~/.oci/config
  ```

The `[DEFAULT]` profile name is what `config_file_profile` in
`variables.tf` defaults to -- leave it as-is unless you use a named profile.

### 4. SSH keypair for the instance itself

Separate from the API key above -- this is what you `ssh` into the box
with once it exists.

```bash
ssh-keygen -t ed25519 -f ~/.ssh/mtg_deck_builder -C "mtg-deck-builder"
```

### 5. Your own IP, for `ssh_allowed_cidr`

```bash
curl ifconfig.me
```

Use the result as `<your-ip>/32` -- don't leave `ssh_allowed_cidr` at its
`0.0.0.0/0` default, which exposes SSH (22) and the k3s API (6443) to the
whole internet.

## Configure and apply

```bash
cp terraform.tfvars.example terraform.tfvars
# edit terraform.tfvars: compartment_id, region, ssh_public_key_path,
# ssh_private_key_path, ssh_allowed_cidr

terraform init
terraform plan
terraform apply
```

## Reading the output / handing off to Ansible

```bash
terraform output instance_public_ip
terraform output ssh_command
```

`infra/ansible/inventory/hosts.ini` is generated automatically by this
module on every `apply` (via `local_file` + `templates/hosts.ini.tpl`) --
**don't hand-edit it**; re-run `terraform apply` after changing any relevant
variable instead. The next phase (Ansible) reads that file directly.

Point your DuckDNS subdomain at `instance_public_ip` manually -- that's
outside Terraform's scope. Because the public IP is a **reserved** (not
ephemeral) OCI resource, it stays the same across instance recreation, so
DuckDNS won't need updating unless you destroy the `oci_core_public_ip`
resource itself.

## Common Always Free gotchas

- **"Out of host capacity" on A1 Flex**: retry the apply, try a different
  availability domain by bumping `availability_domain_number` in
  `terraform.tfvars`, or try again later -- Ampere A1 capacity in Always
  Free is genuinely oversubscribed in some regions.
- **Reserved public IP limit**: Always Free includes exactly one reserved
  public IP per tenancy. If you already have one from unrelated
  experimentation, this module's `apply` will fail until it's freed.
- **`terraform validate`/`fmt` work without OCI credentials** (they don't
  call the API); `plan`/`apply` need `~/.oci/config` to be correct.
