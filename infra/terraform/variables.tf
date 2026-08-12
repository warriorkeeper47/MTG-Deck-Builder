variable "compartment_id" {
  type        = string
  description = "OCID of the compartment to create all resources in (the tenancy root compartment OCID works fine for a solo Always Free account)."
}

variable "region" {
  type        = string
  description = "OCI region identifier, e.g. \"us-ashburn-1\"."
}

variable "config_file_profile" {
  type        = string
  default     = "DEFAULT"
  description = "Profile name in ~/.oci/config to authenticate with."
}

variable "availability_domain_number" {
  type        = number
  default     = 1
  description = "1-based index into the compartment's availability domain list. Bump this and re-plan if Always Free Ampere A1 capacity is unavailable in AD 1."
}

variable "ssh_public_key_path" {
  type        = string
  default     = "~/.ssh/id_rsa.pub"
  description = "Local path to the SSH public key injected into the instance via cloud-init metadata."
}

variable "ssh_private_key_path" {
  type        = string
  default     = "~/.ssh/id_rsa"
  description = "Local path to the matching SSH private key. Terraform never reads its contents -- only this path string is rendered into the generated Ansible inventory."
}

variable "ssh_allowed_cidr" {
  type        = string
  default     = "0.0.0.0/0"
  description = "CIDR block allowed to reach SSH (22) and the k3s API (6443). Restrict this to your own IP (e.g. \"203.0.113.4/32\") rather than leaving the default wide open."
}

variable "ssh_user" {
  type        = string
  default     = "ubuntu"
  description = "Default login user on the Canonical Ubuntu image."
}

variable "instance_display_name" {
  type        = string
  default     = "mtg-deck-builder"
  description = "Instance display name and VNIC hostname label."
}

variable "instance_ocpus" {
  type        = number
  default     = 4
  description = "OCPU count for the Ampere A1 Flex shape_config. 4 is the Always Free tier max."
}

variable "instance_memory_gb" {
  type        = number
  default     = 24
  description = "Memory (GB) for the Ampere A1 Flex shape_config. 24 is the Always Free tier max."
}

variable "boot_volume_size_gb" {
  type        = number
  default     = 50
  description = "Boot volume size in GB. Always Free includes 200GB total block storage across all volumes."
}

variable "vcn_cidr_block" {
  type        = string
  default     = "10.0.0.0/16"
  description = "CIDR block for the VCN."
}

variable "subnet_cidr_block" {
  type        = string
  default     = "10.0.1.0/24"
  description = "CIDR block for the public subnet."
}

variable "freeform_tags" {
  type        = map(string)
  default     = {}
  description = "Optional freeform tags applied to taggable resources."
}
