# 산출물과 Storybook 공개 도메인 운영 검증

2026년 12월 22일, 쿠키가 없는 새 브라우저에서 [프로젝트 산출물](https://deliverables.paperbird.cloud)과 [디자인 시스템](https://storybook.paperbird.cloud)을 열었다. 두 사이트의 공개 전환으로 [이전 배포 기록](2026-12-22-deliverables-production.md)의 직원 로그인 조건은 더 이상 적용되지 않는다. 직원용 Papers의 인증은 유지한다.

## 배포 내역

- #312에서 [산출물 앱](../../../../apps/deliverables/README.md)과 [Storybook 앱](../../../../apps/storybook/README.md)을 분리했다. 실행·빌드는 독립적이며 운영에서는 기존 웹 이미지에 두 앱의 정적 결과를 포함한다. #313에서 두 앱의 변경 감지와 검사를 웹 CI에 추가했다.
- #314와 #315에서 기존 CloudFront 배포와 와일드카드 인증서를 재사용했다. 첫 계획은 점검용 S3 정책 재계산이 포함돼 적용하지 않았다. [두 번째 계획](https://github.com/hwaryongsunjeong/Papers/actions/runs/51003822348)의 해시를 검증한 후 [저장된 계획을 적용](https://github.com/hwaryongsunjeong/Papers/actions/runs/51004015589)했다. Route 53 A·AAAA 4개 생성, CloudFront 배포 1개 변경(별칭 2개 추가), 삭제 0개였다.
- Storybook의 하위 파일이 404를 반환해 Gateway 경로를 확인했다. 루트 접두사 변환에서 마지막 슬래시가 사라져 #316에서 [파일명과 자산 디렉터리를 구분](../../../infra/docs/adr/ADR-20261222-public-project-sites.md)했다. 공개 HTTPRoute 세 개 모두 Accepted와 ResolvedRefs가 True였다.
- [웹 CI와 이미지 발행](https://github.com/hwaryongsunjeong/Papers/actions/runs/51004381186)이 성공했다. 웹 이미지 `a34d8b31`, GitOps 리비전 `0e2a7a09` 반영 후 Argo CD는 Synced / Healthy, 새 Pod는 Ready 1/1, 재시작 0회였다.

## 운영 확인 결과

| 확인 항목 | 관찰한 결과 |
| --- | --- |
| 산출물 | 루트 GET 200. 문서 42개가 등록됐고 보안 탭 본문이 표시됐다. 디자인 시스템 링크가 Storybook 전용 도메인을 새 탭에서 열었다. |
| Storybook | 루트, `/index.json`, `/iframe.html` 모두 200. 기본 갤러리에서 ‘메인 사이드바’를 검색해 `ShellSidebar`를 열고 접기 동작과 펼치기 버튼을 확인했다. |
| 이전 링크 | 기존 `paperbird.cloud/deliverables`와 `paperbird.cloud/storybook/index.html?path=/story/papers--gallery`는 각각 새 도메인으로 307 이동했다. 선택한 스토리를 가리키는 쿼리가 유지됐다. |
| 직원 서비스 분리 | 세션 없이 `/api/identity/v2/auth/me`를 요청했을 때 공개 도메인 두 곳은 404, 직원용 `paperbird.cloud`는 401을 반환했다. 직원용 웹의 `/health`는 200이었다. |

분리 전후 로컬 인덱스의 기존 스토리 ID 567개가 모두 유지됐고 운영 인덱스에서도 567개를 확인했다. 개별 상호작용은 위 시나리오를 검증했다. Storybook 최상위 파일이나 디렉터리가 추가되면 게이트웨이 허용 목록과 실제 빌드 결과를 대조한다.
