output "instance_id" {
  value = oci_core_instance.vm.id
}

output "instance_public_ip" {
  value = oci_core_public_ip.reserved.ip_address
}

output "instance_private_ip" {
  value = data.oci_core_private_ips.vm.private_ips[0].ip_address
}

output "availability_domain" {
  value = local.availability_domain
}

output "image_id" {
  value = data.oci_core_images.ubuntu.images[0].id
}

output "vcn_id" {
  value = oci_core_vcn.main.id
}

output "subnet_id" {
  value = oci_core_subnet.public.id
}

output "ssh_user" {
  value = var.ssh_user
}

output "ssh_command" {
  value = "ssh ${var.ssh_user}@${oci_core_public_ip.reserved.ip_address}"
}

output "ansible_inventory_path" {
  value = local_file.ansible_inventory.filename
}
