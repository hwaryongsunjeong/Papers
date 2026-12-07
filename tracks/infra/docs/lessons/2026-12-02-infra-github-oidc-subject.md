# GitHub OIDC subject는 실제 저장소 설정을 먼저 확인한다

- 날짜 / 관련 이슈·PR: 2026-12-02 / #57, PR #112·#113
- 증상: develop의 이미지 게시에서 `AssumeRoleWithWebIdentity`가 거부됐다.
- 원인: 저장소에 owner·repository ID가 포함된 immutable subject가 적용돼 있었지만 IAM 신뢰 정책에 이름만 있는 이전 형식을 넣었다. 실제 GitHub 저장소의 OIDC 설정을 생성 전에 조회하지 않았다.
- 수정: GitHub OIDC 설정에서 확인한 owner·repository ID와 develop ref를 정확히 지정해 신뢰 정책을 수정하고 실제 게시 workflow에서 다시 확인한다.
- 예방: OIDC 신뢰 정책을 작성하기 전에 해당 저장소의 subject 설정과 발급 형식을 확인하고, 보호된 이벤트의 실제 역할 획득과 다른 주체의 거부를 검증한다. 토큰 원문은 로그에 남기지 않는다.
