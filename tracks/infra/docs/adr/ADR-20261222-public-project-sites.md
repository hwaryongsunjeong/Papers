# 산출물과 Storybook 전용 도메인

2026-12-22 · 팀장 승인. 프로젝트 심사자가 직원 계정 없이 공개 자료를 볼 수 있도록 서비스와 다른 호스트를 사용한다.

| 공개 호스트 | 게이트웨이 경로 | 웹에서 제공하는 파일 |
| --- | --- | --- |
| deliverables.paperbird.cloud | 루트만 /deliverables로 변환 | 빌드 시 조립한 HTML |
| storybook.paperbird.cloud | 루트는 /storybook/index.html, 나머지는 /storybook/ 아래로 변환 | Storybook 정적 빌드 |

기존 CloudFront와 와일드카드 ACM 인증서를 사용한다. 두 HTTPRoute는 Cookie와 Authorization을 제거한다. 두 호스트에는 직원 웹 또는 API로 연결하는 기본 경로를 만들지 않는다. 기존 paperbird.cloud의 두 주소는 공개 도메인으로 이동한다. EKS 중단 시에는 기존 점검 페이지 정책을 따른다.

## 전환과 복구

- 저장된 foundation plan이 CloudFront 별칭 2개 추가와 Route 53 A·AAAA 4개 생성만 포함할 때 적용한다. 기존 별칭, 인증서, 오리진과 캐시 정책을 유지한다.
- HTTPRoute의 Accepted와 ResolvedRefs, HTTPS 루트와 자산, 이전 링크 이동, 직원 경로 차단 및 기존 Identity 인증을 확인한다.
- 공개를 중단하려면 두 HTTPRoute를 먼저 제거하고 기존 웹의 인증 경로를 복원한다. DNS와 별칭 제거는 별도 plan 검토 후 적용한다.

## 점검 페이지 정책 비교

첫 plan 51003494699는 별칭 변경 시 CloudFront 배포에 의존하는 정책 문서의 조회가 적용 시점으로 미뤄져 점검 버킷 정책까지 변경으로 표시했다. 이 plan은 적용하지 않았다. 기존 서비스 주체, 읽기 권한, 객체 범위, 배포 ARN 조건을 동일하게 유지하고 jsonencode로 직접 구성해 plan에서 정책 차이를 비교한다. 정책 변경이 없는 plan만 적용한다.

## 정적 파일 경로 보정

실제 Gateway에서 루트 접두사 변환의 마지막 슬래시가 사라져 index.json과 iframe.html이 404를 반환했다. 루트 파일은 정확한 이름, 하위 자산은 디렉터리 단위로 매칭해 파일 경계를 유지한다. 두 HTTPRoute에 빌드 최상위 파일과 디렉터리만 허용하며 새 파일 종류가 추가되면 경로 목록도 갱신한다. 직원 API와 로그인 경로는 전송하지 않는다.

## 결정 철회

2026-12-22 요청에 따라 두 공개 호스트를 철회한다. 공개 전용 HTTPRoute 세 개와 DNS 레코드 네 개, CloudFront 별칭 두 개만 제거한다. 기존 배포와 와일드카드 인증서, 점검 페이지 정책은 유지한다. 제출용 산출물은 별도 정적 파일로 제공한다.
