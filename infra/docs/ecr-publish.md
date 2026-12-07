# GitHub Actions 웹 ECR 게시 권한

## v8 게시 기준

GitHub Actions는 `main`의 승인된 소스에서 빌드한 이미지를 ECR에 게시한다. AWS OIDC 신뢰 조건과 워크플로 브랜치 조건을 함께 전환하고 승인된 이벤트에서만 역할을 얻는지 검증한다. 기존 `papers/web` 이미지 경로는 AWS 리소스 식별자다. [v8 아키텍처](../../tracks/infra/docs/architecture-v8.md)

## OUTDATED — 전환 전 게시 설정

> 아래는 `develop`용 OIDC 신뢰 정책과 기존 역할의 기록이다.

웹 이미지는 GitHub Actions가 빌드하고 ECR `papers/web`에 게시한다. Terraform foundation은 GitHub OIDC 공급자, `papers-github-web-ecr` 역할 및 웹 저장소에 한정된 게시 정책을 관리한다. OIDC의 audience는 `sts.amazonaws.com`이고 subject는 `repo:hwaryongsunjeong@360544457/Papers@1469735675:ref:refs/heads/develop`이다. GitHub Environment를 사용하는 job은 subject 형식이 달라 이 역할을 획득할 수 없으므로 별도 변경·검증이 필요하다. 역할은 Terraform apply나 EKS 배포 권한이 없다.

`ecr:GetAuthorizationToken`은 AWS가 리소스별 제한을 지원하지 않아 `*`에 부여한다. 이미지 업로드·게시 권한은 웹 저장소 ARN으로 제한한다. GitHub Actions job은 게시 시에만 `id-token: write`를 사용하고, PR 코드 실행과 게시 권한을 분리한다. 이미지 빌드·게시 workflow와 Dockerfile은 별도 하네스 및 서비스 경로에서 진행한다.

인프라 담당자는 #52의 클러스터 IAM 역할보다 웹 OIDC 역할을 먼저 구현하도록 작업 순서를 변경했다. #52의 노드·운영 역할은 이 작업이 대신하지 않는다. 코드가 병합되고 CodeBuild plan을 검토하면 담당자가 apply를 수동 시작한다. 실제 GitHub 토큰 획득, 다른 브랜치 거부, 대상 외 ECR 게시 거부는 workflow가 준비된 후 검증한다.

## CodeBuild 실행 역할

Terraform 실행 역할은 수동 관리한다. foundation plan 역할에 아래 IAM 읽기 권한을, apply 역할에 읽기와 생성 권한을 인라인 정책으로 추가한다. `<ACCOUNT_ID>`를 대상 계정으로 바꾼다. Terraform 역할에 지정된 단일 역할의 정책 생성 권한이 있으므로 이를 실행할 수 있는 사람과 프로젝트 설정을 제한하고 CodeBuild 변경도 검토한다. 아래 정책은 정상 생성에 한정하며 삭제 권한은 포함하지 않는다. 지정된 웹 역할의 신뢰 정책 변경은 포함한다. 향후 변경은 권한을 별도 검토한다.

IAM 콘솔에서 **Roles → papers-terraform-plan → Add permissions → Create inline policy → JSON**을 열어 첫 정책을 붙여 넣고 `web-oidc-read`로 저장한다. 같은 방식으로 `papers-terraform-apply`에 두 번째 정책을 `web-oidc-create`로 저장한다. 2026-12-02 해당 정책을 실제 역할에 추가하고 IAM 시뮬레이션에서 지정 리소스의 필요한 동작 허용과 다른 역할·삭제 거부를 확인했다. 실제 Terraform plan·apply는 아직 실행하지 않았다.

plan `web-oidc-read`:

```json
{
  "Version": "2012-10-17",
  "Statement": [
    {"Effect": "Allow", "Action": ["iam:GetOpenIDConnectProvider", "iam:ListOpenIDConnectProviderTags"], "Resource": "arn:aws:iam::<ACCOUNT_ID>:oidc-provider/token.actions.githubusercontent.com"},
    {"Effect": "Allow", "Action": ["iam:GetRole", "iam:ListRolePolicies", "iam:GetRolePolicy", "iam:ListAttachedRolePolicies", "iam:ListInstanceProfilesForRole", "iam:ListRoleTags"], "Resource": "arn:aws:iam::<ACCOUNT_ID>:role/papers-github-web-ecr"}
  ]
}
```

apply `web-oidc-create`:

```json
{
  "Version": "2012-10-17",
  "Statement": [
    {"Effect": "Allow", "Action": ["iam:CreateOpenIDConnectProvider", "iam:GetOpenIDConnectProvider", "iam:ListOpenIDConnectProviderTags", "iam:TagOpenIDConnectProvider"], "Resource": "arn:aws:iam::<ACCOUNT_ID>:oidc-provider/token.actions.githubusercontent.com"},
    {"Effect": "Allow", "Action": ["iam:CreateRole", "iam:GetRole", "iam:ListRolePolicies", "iam:GetRolePolicy", "iam:ListAttachedRolePolicies", "iam:ListInstanceProfilesForRole", "iam:ListRoleTags", "iam:TagRole", "iam:PutRolePolicy", "iam:UpdateAssumeRolePolicy"], "Resource": "arn:aws:iam::<ACCOUNT_ID>:role/papers-github-web-ecr"}
  ]
}
```

Terraform output은 웹 ECR URL과 게시 역할 ARN을 제공한다. 값은 인프라 담당자가 workflow 설정에 전달하며 Terraform state 전체를 workflow에 공개하지 않는다. [GitHub AWS OIDC](https://docs.github.com/en/actions/how-tos/secure-your-work/security-harden-deployments/oidc-in-aws) · [ECR 게시 권한](https://docs.aws.amazon.com/AmazonECR/latest/userguide/image-push-iam.html)

2026-12-02 develop 게시 run `46881331769`의 OIDC 역할 획득은 신뢰 정책의 이전 subject 형식이 실제 저장소의 immutable subject와 일치하지 않아 거부됐다. GitHub 저장소 OIDC 설정의 owner ID·repository ID와 공식 형식을 확인해 신뢰 정책을 수정했다. 실제 토큰으로 수정 후 재검증해야 한다.
