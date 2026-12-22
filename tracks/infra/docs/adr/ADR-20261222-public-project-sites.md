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
