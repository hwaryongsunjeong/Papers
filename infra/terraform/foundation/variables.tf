variable "expected_account_id" {
  description = "승인된 AWS 계정 ID. 환경변수 등으로 전달하며 저장소에 기록하지 않는다."
  type        = string
  sensitive   = true

  validation {
    condition     = can(regex("^[0-9]{12}$", var.expected_account_id))
    error_message = "expected_account_id에는 12자리 AWS 계정 ID가 필요합니다."
  }
}

variable "eks_developer_user_names" {
  description = "eks-developer-role을 사용할 기존 IAM 사용자 이름."
  type        = set(string)
  default     = ["papers-user1", "papers-user2", "papers-user3", "papers-user4"]

  validation {
    condition     = length(var.eks_developer_user_names) > 0 && alltrue([for name in var.eks_developer_user_names : can(regex("^[A-Za-z0-9+=,.@_-]{1,64}$", name))])
    error_message = "하나 이상의 유효한 IAM 사용자 이름을 지정해야 합니다."
  }
}

variable "eks_admin_user_names" {
  description = "EKS 관리자 역할(papers-eks-admin, cluster-admin)로 전환할 수 있는 IAM 사용자 이름."
  type        = set(string)
  default     = ["papers-user1", "papers-user2", "papers-user3", "papers-user4"]

  validation {
    condition     = length(var.eks_admin_user_names) > 0 && alltrue([for name in var.eks_admin_user_names : can(regex("^[A-Za-z0-9+=,.@_-]{1,64}$", name))])
    error_message = "하나 이상의 유효한 IAM 사용자 이름을 지정해야 합니다."
  }
}

variable "aws_region" {
  description = "이 root가 사용할 AWS 리전. 대상 리전을 변경할 때 검증 기준도 함께 갱신한다."
  type        = string
  default     = "ap-northeast-1"

  validation {
    condition     = var.aws_region == "ap-northeast-1"
    error_message = "현재 승인된 대상 리전은 ap-northeast-1입니다."
  }
}

variable "environment" {
  description = "이 root의 환경 이름. 환경이 추가되면 입력과 검증 기준을 함께 정한다."
  type        = string
  default     = "prod"

  validation {
    condition     = var.environment == "prod"
    error_message = "현재 대상 환경은 prod입니다."
  }
}
