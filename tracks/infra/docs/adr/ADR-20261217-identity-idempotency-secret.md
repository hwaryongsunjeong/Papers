# Identity 계정 관리 HMAC 키 운영 연결

- 승인: 사용자가 누락 설정 연결과 Identity 재시작까지 진행하도록 승인(2026-12-17).
- 증거: 관리자 직원 생성 시 `SERVICE_UNAVAILABLE` 503. `UsersService.mutate`는 `IDENTITY_IDEMPOTENCY_HMAC_KEY`가 없거나 32자 미만이면 거절한다. 운영 ConfigMap/Secret에는 키가 없다(값을 조회하지 않고 이름만 검사).
- 결정: `papers/identity/auth` Secrets Manager에 CSPRNG 32바이트 hex 키를 생성하고 `idempotency_hmac_key`를 기존 `identity-db-secrets`의 `IDENTITY_IDEMPOTENCY_HMAC_KEY`에 연결한다. DB 비밀번호와 원본 Secret은 분리하고 기존 envFrom을 재사용한다.
- 키 생성 완료. 값은 메모리에서 CLI 표준입력으로 전달했으며 로그·파일·Git에 저장하지 않았다. 기존 ESO 역할의 `papers/*` 읽기 범위로 연결되므로 IAM 확장은 없다.
- main 반영 후 ExternalSecret Ready와 키 존재 여부를 확인하고 Identity를 재시작한다. 키 변경 시 기존 멱등 요청 해시와 불일치하므로 임의 회전하지 않는다. DB 스키마·사용자 비밀번호·세션 키는 바꾸지 않는다.
- 롤백: 이 참조를 제거하면 다시 계정 관리 쓰기가 503으로 제한된다. 원본 Secret을 삭제하거나 새 키로 교체하지 않는다.
