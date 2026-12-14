variable "expected_account_id" {
  description = "승인된 AWS 계정 ID. 환경변수 등으로 전달하며 저장소에 기록하지 않는다."
  type        = string
  sensitive   = true

  validation {
    condition     = can(regex("^[0-9]{12}$", var.expected_account_id))
    error_message = "expected_account_id에는 12자리 AWS 계정 ID가 필요합니다."
  }
}

variable "aws_region" {
  description = "이 root가 사용할 AWS 리전."
  type        = string
  default     = "ap-northeast-1"

  validation {
    condition     = var.aws_region == "ap-northeast-1"
    error_message = "현재 승인된 대상 리전은 ap-northeast-1입니다."
  }
}

variable "environment" {
  description = "이 root의 환경 이름."
  type        = string
  default     = "prod"

  validation {
    condition     = var.environment == "prod"
    error_message = "현재 대상 환경은 prod입니다."
  }
}

variable "rds_instance_class" {
  description = "RDS MySQL 인스턴스 사양."
  type        = string
  default     = "db.t4g.micro"
}

variable "rds_allocated_storage" {
  description = "RDS MySQL 초기 스토리지 용량 (GiB)."
  type        = number
  default     = 20
}

variable "rds_deletion_protection" {
  description = "RDS 삭제 보호 활성화 여부 (정식 운영 전환 시 true 권장)."
  type        = bool
  default     = false
}

variable "rds_skip_final_snapshot" {
  description = "RDS 삭제 시 최종 스냅샷 생략 여부 (정식 운영 전환 시 false 권장)."
  type        = bool
  default     = true
}
