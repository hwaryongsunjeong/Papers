output "target" {
  description = "민감하지 않은 root 대상 정보"
  value = {
    root        = "cluster"
    environment = var.environment
    region      = var.aws_region
  }
}
