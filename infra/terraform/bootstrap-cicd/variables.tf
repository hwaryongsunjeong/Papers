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

variable "project_resource_policies" {
  description = "Reviewed AWS resource permissions, as JSON policies keyed by plan/apply/destroy. Base policies grant only execution storage, logs and source access."
  type        = map(string)
  default     = {}

  validation {
    condition = alltrue([
      for name, policy in var.project_resource_policies :
      contains(["plan", "apply", "destroy"], name) && can(jsondecode(policy))
    ])
    error_message = "Policies must be valid JSON keyed only by plan, apply or destroy."
  }
}

variable "terraform_variables" {
  description = "Non-secret Terraform input values shared by the projects, without the TF_VAR_ prefix. Never put credentials or passwords here."
  type        = map(string)
  default     = {}

  validation {
    condition = alltrue([
      for name in keys(var.terraform_variables) :
      can(regex("^[a-zA-Z_][a-zA-Z0-9_]*$", name)) && name != "expected_account_id"
    ])
    error_message = "Use Terraform variable names; expected_account_id is fixed by the project."
  }
}

variable "vpc_config" {
  description = "Optional private API access. Enable only after foundation creates a VPC, private subnets, security group and outbound network path."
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
    error_message = "VPC builds need at least one subnet and security group."
  }
}
