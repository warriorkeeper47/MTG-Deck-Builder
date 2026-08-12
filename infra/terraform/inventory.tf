resource "local_file" "ansible_inventory" {
  filename = "${path.module}/../ansible/inventory/hosts.ini"

  content = templatefile("${path.module}/templates/hosts.ini.tpl", {
    public_ip            = oci_core_public_ip.reserved.ip_address
    ssh_user             = var.ssh_user
    ssh_private_key_path = var.ssh_private_key_path
  })

  file_permission = "0644"
}
