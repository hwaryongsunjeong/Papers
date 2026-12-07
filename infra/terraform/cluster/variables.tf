variable "expected_account_id" {
  description = "승인된 AWS 계정 ID. 환경변수 등으로 전달하며 저장소에 기록하지 않는다."
  type        = string
  sensitive   = true

  validation {
    condition     = can(regex("^[0-9]{12}$", var.expected_account_id))
    error_message = "expected_account_id에는 12자리 AWS 계정 ID가 필요합니다."
  }
}

variable "eks_public_access_cidrs" {
  description = "관리자와 개발자가 공통으로 사용하는 EKS API 공인 IP 허용 목록"
  type        = list(string)

  validation {
    condition     = length(var.eks_public_access_cidrs) > 0 && alltrue([for cidr in var.eks_public_access_cidrs : can(cidrhost(cidr, 0)) && cidr != "0.0.0.0/0" && cidr != "::/0"])
    error_message = "최소 한 개의 제한된 CIDR을 지정해야 합니다."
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
