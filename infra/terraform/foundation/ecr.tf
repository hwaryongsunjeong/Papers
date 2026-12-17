# 웹 이미지는 Git 커밋 SHA 태그로 보관하고, 삭제 정책은 추후 별도로 결정한다.
resource "aws_ecr_repository" "web" {
  name                 = "papers/web"
  image_tag_mutability = "IMMUTABLE"
  force_delete         = false

  encryption_configuration {
    encryption_type = "AES256"
  }

  # CI/CD 완료 후 보안 담당자가 이미지 스캔 방식을 검토한다.
  image_scanning_configuration {
    scan_on_push = false
  }
}

resource "aws_ecr_repository" "lms_web" {
  name                 = "papers/lms-web"
  image_tag_mutability = "IMMUTABLE"
  force_delete         = false

  encryption_configuration {
    encryption_type = "AES256"
  }

  image_scanning_configuration {
    scan_on_push = false
  }
}

# vLLM 추론 엔진 이미지 미러링 저장소 (NAT Gateway 대신 S3 Gateway Endpoint로 고속 풀).
resource "aws_ecr_repository" "vllm_openai" {
  name                 = "papers/vllm-openai"
  image_tag_mutability = "IMMUTABLE"
  force_delete         = false

  encryption_configuration {
    encryption_type = "AES256"
  }

  image_scanning_configuration {
    scan_on_push = false
  }
}

# 오목이(API · 인덱서) 공용 ARM64 이미지 저장소.
resource "aws_ecr_repository" "omoki" {
  name                 = "papers/omoki"
  image_tag_mutability = "IMMUTABLE"
  force_delete         = false

  encryption_configuration {
    encryption_type = "AES256"
  }

  image_scanning_configuration {
    scan_on_push = false
  }
}

# AI Lab(API · Outbox 워커) 공용 ARM64 이미지 저장소.
resource "aws_ecr_repository" "ailab" {
  name                 = "papers/ailab"
  image_tag_mutability = "IMMUTABLE"
  force_delete         = false

  encryption_configuration {
    encryption_type = "AES256"
  }

  image_scanning_configuration {
    scan_on_push = false
  }
}

# NestJS 백엔드 서비스(identity · document · lms-api) ARM64 이미지 저장소.
resource "aws_ecr_repository" "identity" {
  name                 = "papers/identity"
  image_tag_mutability = "IMMUTABLE"
  force_delete         = false

  encryption_configuration {
    encryption_type = "AES256"
  }

  image_scanning_configuration {
    scan_on_push = false
  }
}

resource "aws_ecr_repository" "document" {
  name                 = "papers/document"
  image_tag_mutability = "IMMUTABLE"
  force_delete         = false

  encryption_configuration {
    encryption_type = "AES256"
  }

  image_scanning_configuration {
    scan_on_push = false
  }
}

resource "aws_ecr_repository" "lms_api" {
  name                 = "papers/lms-api"
  image_tag_mutability = "IMMUTABLE"
  force_delete         = false

  encryption_configuration {
    encryption_type = "AES256"
  }

  image_scanning_configuration {
    scan_on_push = false
  }
}
