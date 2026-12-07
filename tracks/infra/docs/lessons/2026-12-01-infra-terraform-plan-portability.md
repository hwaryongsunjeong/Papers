# 승인된 Terraform plan의 실행 환경도 보존한다

- 날짜: 2026-12-01
- 상황: CodeBuild가 생성한 plan은 루트만 읽고 루트 세션에서 수동 apply하기로 했다.
- 교훈: 같은 커밋의 plan 파일만 전달한다고 서로 다른 실행 환경에서 동일한 승인 plan을 안전하게 적용할 수 있다고 가정하지 않는다.

Terraform의 저장된 plan에는 절대 경로가 포함될 수 있고 적용 환경에는 동일한 OS·CPU와 provider가 필요하다. CodeBuild 작업 디렉터리와 provider의 보존·재현, 계정·리전·state key·커밋·plan 해시 대조 및 stale plan 거부를 구현하고 격리 환경에서 검증한 뒤 실제 apply에 사용한다. 세부 구현과 실제 검증은 #49에서 진행한다. [Terraform 자동화](https://developer.hashicorp.com/terraform/tutorials/automation/automate-terraform)
