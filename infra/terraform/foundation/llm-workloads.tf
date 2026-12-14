# vLLM 추론 Pod(omoki · ailab 네임스페이스) 전용 Pod Identity IAM 역할.
# papers-llm-models-prod 버킷의 읽기 전용 최소 권한만 부여해 S3 Gateway Endpoint로 모델을 로드한다(NAT $0).

data "aws_iam_policy_document" "vllm_models_trust" {
  statement {
    actions = ["sts:AssumeRole", "sts:TagSession"]

    principals {
      type        = "Service"
      identifiers = ["pods.eks.amazonaws.com"]
    }

    condition {
      test     = "StringEquals"
      variable = "aws:RequestTag/eks-cluster-arn"
      values   = ["arn:aws:eks:${var.aws_region}:${var.expected_account_id}:cluster/papers"]
    }

    condition {
      test     = "StringEquals"
      variable = "aws:RequestTag/kubernetes-namespace"
      values   = ["omoki", "ailab"]
    }

    condition {
      test     = "StringEquals"
      variable = "aws:RequestTag/kubernetes-service-account"
      values   = ["vllm-runner"]
    }
  }
}

resource "aws_iam_role" "vllm_models" {
  name               = "papers-workload-vllm-models"
  assume_role_policy = data.aws_iam_policy_document.vllm_models_trust.json
}

data "aws_iam_policy_document" "vllm_models_s3_read" {
  statement {
    sid = "ListLlmModelsBucket"
    actions = [
      "s3:ListBucket",
      "s3:GetBucketLocation",
    ]
    resources = ["arn:aws:s3:::papers-llm-models-${var.environment}"]
  }

  statement {
    sid       = "ReadLlmModelObjects"
    actions   = ["s3:GetObject"]
    resources = ["arn:aws:s3:::papers-llm-models-${var.environment}/*"]
  }
}

resource "aws_iam_role_policy" "vllm_models_s3_read" {
  name   = "vllm-models-s3-read"
  role   = aws_iam_role.vllm_models.id
  policy = data.aws_iam_policy_document.vllm_models_s3_read.json
}

resource "aws_ssm_parameter" "vllm_models_role_arn" {
  name  = "/papers/workloads/vllm-models-role-arn"
  type  = "String"
  value = aws_iam_role.vllm_models.arn
}
