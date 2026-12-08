terraform {
  backend "s3" {
    key          = "bootstrap-cicd/terraform.tfstate"
    region       = "ap-northeast-1"
    encrypt      = true
    use_lockfile = true
  }
}
