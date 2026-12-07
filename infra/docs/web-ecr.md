# 웹 ECR 저장소

Papers 웹 소스는 `apps/papers_web`이다. v8은 `main`의 승인된 빌드를 ECR에 게시하고 Argo CD가 digest를 동기화한다. 아래 저장소와 IAM 기록은 기존 계정 자산과 검증을 설명한다. [ECR 게시 권한](ecr-publish.md)

[이슈 #53](https://github.com/hwaryongsunjeong/Papers/issues/53)의 첫 배포 단위는 `papers/web`이다. Terraform foundation에서 도쿄 리전에 생성하도록 선언한다. 저장소는 AES256 암호화와 불변 이미지 태그를 사용한다. 이미지를 자동 삭제하는 lifecycle 정책은 초기에는 설정하지 않는다. `force_delete = false`이므로 이미지가 남은 저장소를 Terraform이 강제 삭제하지 않는다. 이후 삭제 기준을 정할 때 배포·롤백에 필요한 digest를 보존해야 한다.

웹은 ARM을 목표로 하므로 후속 이미지 빌드에서는 `linux/arm64`를 명시하고 게시된 이미지 manifest를 확인한다. ECR 저장소 자체는 특정 CPU 아키텍처에 묶이지 않는다. Dockerfile, GitHub Actions 게시 workflow, OIDC 게시 역할은 별도 작업이다. 이미지 취약점 스캔은 CI/CD 완료 후 보안 담당자가 검토한다. 현재 저장소의 push 시 스캔은 끈다.

## Terraform 실행 역할

Terraform 실행 기반은 수동 관리한다. 2026-12-02 두 CodeBuild 역할에 아래 인라인 정책을 적용했다. 콘솔에서 복구할 때는 IAM의 각 역할에서 같은 정책을 생성한다. `<ACCOUNT_ID>`는 콘솔에서 확인한 계정 ID로 바꾸고, 리전을 바꿀 때는 ARN도 함께 검토한다. 이 권한은 ECR 이미지 게시 권한이 아니다. 실제 게시 역할은 GitHub OIDC 작업에서 별도로 제한한다.

`papers-terraform-plan`의 `web-ecr-read`:

```json
{
  "Version": "2012-10-17",
  "Statement": [{
    "Effect": "Allow",
    "Action": ["ecr:DescribeRepositories", "ecr:ListTagsForResource"],
    "Resource": "arn:aws:ecr:ap-northeast-1:<ACCOUNT_ID>:repository/papers/web"
  }]
}
```

`papers-terraform-apply`의 `web-ecr-manage`:

```json
{
  "Version": "2012-10-17",
  "Statement": [{
    "Effect": "Allow",
    "Action": ["ecr:CreateRepository", "ecr:DescribeRepositories", "ecr:ListTagsForResource", "ecr:TagResource"],
    "Resource": "arn:aws:ecr:ap-northeast-1:<ACCOUNT_ID>:repository/papers/web"
  }]
}
```

위 정책은 현재 저장소 생성과 조회에 필요한 범위다. 삭제·설정 변경은 포함하지 않으므로 향후 변경을 계획할 때 필요한 권한을 별도 검토한다. 계획 결과를 확인하고 담당자가 CodeBuild apply를 수동 시작한다. Terraform 실행 권한과 GitHub Actions의 이미지 게시 권한을 혼동하지 않는다.

## 검증 및 남은 작업

- 저장소 생성 후 암호화·태그 불변성·자동 스캔 설정과 lifecycle 정책 부재를 실제 AWS에서 확인한다.
- lifecycle 정책을 사용하지 않으므로 lifecycle preview 대상은 없다. 이미지 저장 비용을 모니터링하고 정리 기준은 후속 결정한다.
- 게시 권한·다른 저장소 접근 거부는 #57, 태그 불변성의 실제 게시 시험과 이미지 digest 확인은 CI/CD 게시 작업에서 검증한다.
- 아직 ECR 저장소, 게시 역할 또는 Dockerfile이 생성됐다는 의미가 아니다.

2026-12-02 IAM 시뮬레이션에서 plan 역할의 웹 저장소 조회, apply 역할의 웹 저장소 생성·조회·태그 권한을 확인했다. 다른 저장소에 대한 동일 권한과 plan 역할의 생성, apply 역할의 저장소 삭제는 허용되지 않았다. 시뮬레이션은 실제 plan·apply 결과를 대신하지 않는다.
