terraform {
  backend "s3" {
    key          = "cluster/terraform.tfstate"
    region       = "ap-northeast-1"
    encrypt      = true
    use_lockfile = true
  }
}
