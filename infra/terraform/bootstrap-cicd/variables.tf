variable "expected_account_id" {
  description = "AWS account permitted to own these resources."
  type        = string

  validation {
    condition     = can(regex("^[0-9]{12}$", var.expected_account_id))
    error_message = "expected_account_id must be a 12-digit AWS account ID."
  }
}

variable "state_bucket_name" {
  description = "Versioned state bucket created by bootstrap-storage."
  type        = string
}

variable "plan_bucket_name" {
  description = "Separate versioned saved-plan bucket created by bootstrap-storage."
  type        = string
}

variable "vpc_config" {
  description = "Private VPC configuration for the CodeBuild-hosted GitHub Actions runner. Enable after foundation creates the VPC, private subnets and CodeBuild security group."
  type = object({
    vpc_id             = string
    subnet_ids         = list(string)
    security_group_ids = list(string)
  })
  default = null

  validation {
    condition = var.vpc_config == null ? true : (
      length(var.vpc_config.subnet_ids) > 0 && length(var.vpc_config.security_group_ids) > 0
    )
    error_message = "VPC runner requires at least one subnet and security group."
  }
}
