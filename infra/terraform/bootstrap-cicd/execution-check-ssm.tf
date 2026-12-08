# 1단계 CodeBuild 실제 AWS 생성 경로 확인용 최소 권한 정책이다.
# plan 역할은 고정 이름 비민감 SSM 파라미터 1개의 조회만, apply 역할은 해당 항목의 생성·변경만 허용한다.
# 실행 검증이 완료되면 이 파일과 execution-check root를 함께 정리한다.

locals {
  execution_check_ssm_parameter_arn = "arn:aws:ssm:ap-northeast-1:${var.expected_account_id}:parameter/papers/execution-check/verification"
}

data "aws_iam_policy_document" "execution_check_ssm_plan" {
  statement {
    sid       = "ReadExecutionCheckParameter"
    actions   = ["ssm:GetParameter", "ssm:GetParameters", "ssm:ListTagsForResource"]
    resources = [local.execution_check_ssm_parameter_arn]
  }

  # Terraform AWS provider의 aws_ssm_parameter 조회가 메타데이터 확인에 사용하며 값은 반환하지 않는다.
  statement {
    sid       = "DescribeParameterMetadata"
    actions   = ["ssm:DescribeParameters"]
    resources = ["*"]
  }
}

data "aws_iam_policy_document" "execution_check_ssm_apply" {
  statement {
    sid = "ManageExecutionCheckParameter"
    actions = [
      "ssm:GetParameter",
      "ssm:GetParameters",
      "ssm:ListTagsForResource",
      "ssm:PutParameter",
      "ssm:AddTagsToResource",
      "ssm:RemoveTagsFromResource",
    ]
    resources = [local.execution_check_ssm_parameter_arn]
  }

  statement {
    sid       = "DescribeParameterMetadata"
    actions   = ["ssm:DescribeParameters"]
    resources = ["*"]
  }
}

resource "aws_iam_role_policy" "execution_check_ssm_plan" {
  name   = "execution-check-ssm-read"
  role   = aws_iam_role.terraform["plan"].id
  policy = data.aws_iam_policy_document.execution_check_ssm_plan.json
}

resource "aws_iam_role_policy" "execution_check_ssm_apply" {
  name   = "execution-check-ssm-write"
  role   = aws_iam_role.terraform["apply"].id
  policy = data.aws_iam_policy_document.execution_check_ssm_apply.json
}
