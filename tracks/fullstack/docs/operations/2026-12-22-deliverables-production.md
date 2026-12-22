# 산출물과 Storybook 운영 배포 검증

2026년 12월 22일, 직원 세션으로 [프로젝트 산출물](https://paperbird.cloud/deliverables)에서 [디자인 시스템](https://paperbird.cloud/storybook/)까지 이동해 확인했다.

## 배포 기준

[설계 문서 #307](https://github.com/hwaryongsunjeong/Papers/pull/307) → [루트 README #309](https://github.com/hwaryongsunjeong/Papers/pull/309) → [웹 #308](https://github.com/hwaryongsunjeong/Papers/pull/308) 순서로 머지했다. 웹 빌드가 두 문서 변경을 함께 읽도록 했다.

| 단계 | 확인 결과 |
| --- | --- |
| 로컬 통합 검사 | 의존 패키지 빌드, 웹 format·lint·typecheck·test·build, Storybook 빌드 모두 종료 코드 0. 테스트 82개 파일 477건 통과. 검사한 파일 트리와 머지 직후 main이 일치했다. |
| [웹 CI와 이미지 발행](https://github.com/hwaryongsunjeong/Papers/actions/runs/50997819846) | 웹 검사와 ARM 이미지 발행 성공. 웹 이미지 태그는 머지 커밋 `2625a012`의 전체 SHA, GitOps 갱신은 `b8950546`. |
| 운영 배포 | papers-web 롤아웃 완료. 새 Pod Ready 1/1, 재시작 0회. Argo CD가 `b8950546`에서 Synced / Healthy. 공개 `/health`는 HTTP 200. |

## 운영 Chrome에서 확인한 동작

| 대상 | 확인 결과 |
| --- | --- |
| 산출물 | 로그인 후 HTTP 200. 문서 목록 42개, 풀스택·보안·인프라 탭 전환과 README의 오목이 및 서비스 이미지 4개 로딩을 확인했다. |
| API 명세 | `POST /v2/reports/jobs` 검색 결과에서 자동 보고서 생성 접수 상세와 서비스팀 STAFF·LEAD 권한 안내가 열렸다. 실제 생성 요청은 보내지 않았다. |
| 디자인 시스템 | 산출물 링크가 새 탭에서 열렸다. 운영 인덱스에 스토리 567개가 등록됐다. 공용 UI 21개, 업무·공통 542개, 디자인 기준 3개, 갤러리 1개다. |
| 컴포넌트 탐색 | `ReviewComposer`로 부모 화면 `Reviews`를 찾았다. ‘메인 사이드바’로 `ShellSidebar`를 열어 접기와 펼치기 버튼 전환, 속성 표 24행을 확인했다. |
| 상태 예시 | 오류 상태를 선택하면 ‘제목을 입력해 주세요.’가 표시됐다. 미리보기에서 Identity의 `/api/identity/v2/auth/me`를 조회하는 요청은 브라우저가 차단했다. |

## 접근 제어와 검증 범위

- 비로그인 상태에서 `/deliverables`와 `/storybook/` 아래의 `index.html`, `iframe.html`, `index.json`은 HTTP 303으로 로그인 화면에 연결됐다. `/storybook/` 자체는 경로 정규화와 시작 화면 이동을 먼저 거친다.
- `/private/deliverables.html`과 `/storybook-static/index.html` 직접 요청은 HTTP 404였다. 직원 인증은 웹 화면과 목록에 적용한다. 공개 저장소와 정적 JS·CSS·이미지에는 비밀값이나 실제 사용자 정보를 넣지 않는다.
- 문서와 스토리 수는 운영 목록을 기준으로 집계했다. 상호작용은 위 시나리오를 중심으로 확인했으며 567개 스토리의 모든 동작을 전수 검사하지 않았다.
