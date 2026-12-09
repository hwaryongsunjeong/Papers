# 백업 버킷과 Pod Identity 역할은 cluster 삭제 후에도 유지한다.
resource "aws_s3_bucket" "velero" {
  bucket        = "papers-velero-${var.expected_account_id}"
  force_destroy = false
}

resource "aws_s3_bucket_public_access_block" "velero" {
  bucket                  = aws_s3_bucket.velero.id
  block_public_acls       = true
  block_public_policy     = true
  ignore_public_acls      = true
  restrict_public_buckets = true
}

resource "aws_s3_bucket_server_side_encryption_configuration" "velero" {
  bucket = aws_s3_bucket.velero.id
  rule {
    apply_server_side_encryption_by_default {
      sse_algorithm = "AES256"
    }
  }
}

data "aws_iam_policy_document" "velero_trust" {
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
      values   = ["velero"]
    }

    condition {
      test     = "StringEquals"
      variable = "aws:RequestTag/kubernetes-service-account"
      values   = ["velero"]
    }
  }
}

resource "aws_iam_role" "velero" {
  name               = "papers-velero"
  assume_role_policy = data.aws_iam_policy_document.velero_trust.json
}

data "aws_iam_policy_document" "velero_s3" {
  statement {
    actions   = ["s3:GetBucketLocation", "s3:ListBucket", "s3:ListBucketMultipartUploads"]
    resources = [aws_s3_bucket.velero.arn]
  }

  statement {
    actions   = ["s3:GetObject", "s3:PutObject", "s3:DeleteObject", "s3:AbortMultipartUpload", "s3:ListMultipartUploadParts"]
    resources = ["${aws_s3_bucket.velero.arn}/*"]
  }
}

resource "aws_iam_role_policy" "velero_s3" {
  name   = "velero-backup-storage"
  role   = aws_iam_role.velero.id
  policy = data.aws_iam_policy_document.velero_s3.json
}

# 복원 판정 Job은 백업을 읽기만 하며 Velero 서버 역할과 분리한다.
data "aws_iam_policy_document" "velero_restore_check_trust" {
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
      values   = ["velero"]
    }

    condition {
      test     = "StringEquals"
      variable = "aws:RequestTag/kubernetes-service-account"
      values   = ["papers-restore-check"]
    }
  }
}

resource "aws_iam_role" "velero_restore_check" {
  name               = "papers-velero-restore-check"
  assume_role_policy = data.aws_iam_policy_document.velero_restore_check_trust.json
}

data "aws_iam_policy_document" "velero_restore_check" {
  statement {
    actions   = ["s3:ListBucket"]
    resources = [aws_s3_bucket.velero.arn]

    condition {
      test     = "StringLike"
      variable = "s3:prefix"
      values   = ["backups/", "backups/*"]
    }
  }

  statement {
    actions   = ["s3:GetObject"]
    resources = ["${aws_s3_bucket.velero.arn}/backups/*/velero-backup.json"]
  }

  statement {
    actions   = ["ssm:GetParameter"]
    resources = ["arn:aws:ssm:${var.aws_region}:${var.expected_account_id}:parameter/papers/recovery/*"]
  }
}

resource "aws_iam_role_policy" "velero_restore_check" {
  name   = "velero-backup-read"
  role   = aws_iam_role.velero_restore_check.id
  policy = data.aws_iam_policy_document.velero_restore_check.json
}

resource "aws_ssm_parameter" "velero" {
  for_each = toset(["bucket", "role-arn", "restore-check-role-arn"])
  name     = "/papers/velero/${each.key}"
  type     = "String"
  value = {
    bucket                 = aws_s3_bucket.velero.id
    role-arn               = aws_iam_role.velero.arn
    restore-check-role-arn = aws_iam_role.velero_restore_check.arn
  }[each.key]
}
