provider "oci" {
  region              = var.region
  auth                = "ApiKey"
  config_file_profile = var.config_file_profile
}
