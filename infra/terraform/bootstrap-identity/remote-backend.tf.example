# Activate only after the existing local state has been copied for migration.
terraform {
  backend "s3" {
    key          = "bootstrap-identity/terraform.tfstate"
    region       = "ap-northeast-1"
    encrypt      = true
    use_lockfile = true
  }
}
