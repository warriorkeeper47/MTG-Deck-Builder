data "oci_core_images" "ubuntu" {
  compartment_id   = var.compartment_id
  operating_system = "Canonical Ubuntu"
  shape            = "VM.Standard.A1.Flex"
  sort_by          = "TIMECREATED"
  sort_order       = "DESC"
}

resource "oci_core_instance" "vm" {
  compartment_id      = var.compartment_id
  availability_domain = local.availability_domain
  display_name        = var.instance_display_name
  shape               = "VM.Standard.A1.Flex"
  freeform_tags       = var.freeform_tags

  shape_config {
    ocpus         = var.instance_ocpus
    memory_in_gbs = var.instance_memory_gb
  }

  source_details {
    source_type             = "image"
    source_id               = data.oci_core_images.ubuntu.images[0].id
    boot_volume_size_in_gbs = var.boot_volume_size_gb
  }

  create_vnic_details {
    subnet_id        = oci_core_subnet.public.id
    assign_public_ip = false # a reserved public IP is attached separately below
    hostname_label   = var.instance_display_name
  }

  metadata = {
    ssh_authorized_keys = file(pathexpand(var.ssh_public_key_path))
  }

  # No user_data / cloud-init beyond the SSH key above -- Ansible owns all
  # software bootstrap (Docker, k3s, firewall) in the next phase.
}

data "oci_core_vnic_attachments" "vm" {
  compartment_id = var.compartment_id
  instance_id    = oci_core_instance.vm.id
}

data "oci_core_private_ips" "vm" {
  vnic_id = data.oci_core_vnic_attachments.vm.vnic_attachments[0].vnic_id
}

resource "oci_core_public_ip" "reserved" {
  compartment_id = var.compartment_id
  lifetime       = "RESERVED"
  display_name   = "${var.instance_display_name}-public-ip"
  private_ip_id  = data.oci_core_private_ips.vm.private_ips[0].id
  freeform_tags  = var.freeform_tags
}
