# 학습 로그 실제 로그인 검증과 화면 차이 조사 (2026-12-17)

## 실제 데이터 검증

- 사용자가 검증 Chrome에서 서비스팀 직원 계정을 직접 생성·로그인·비밀번호 변경했다. 비밀번호/세션 토큰을 수집하거나 기록하지 않았다.
- 로컬 프론트(`localhost:3101`) → 루프백 프록시 → EKS port-forward → 운영 Identity/Document API. 프론트 운영 배포 완료를 의미하지 않는다.
- d7/d30 집계 API 모두 HTTP 200. 화면/API 모두 로그 2건, 학습자 1명, 영상 조회 1건, 퀴즈 제출 0건. 평균 점수 null은 `—`로 표시한다.
- 집계 cutoff는 2026-12-16T15:00:00Z(12/17 KST 자정), refreshed_at 2026-12-17T02:39:58Z. 집계에 오늘 이벤트는 포함하지 않는다.
- 기간 d7 변경, learner01 선택, URL 반영 및 새로고침 후 필터 유지 확인. 원본 집계 기간 로그 2행 표시.
- 오늘 원본 API HTTP 200, 3건(course_start/video_pause/video_start). UI도 3건. quiz_submit 필터는 빈 상태 0건이며 전체 이벤트로 복원하면 3건이다.
- UI 오류 alert 없음. 데스크톱/390px 화면 스크린샷 기록(로컬 `/tmp/papers-dashboard-check/learning-live-{desktop,mobile}.png`). 새로고침 시 원본 로그의 임시 기간/이벤트 선택은 초기값으로 돌아오며 집계 기간/학습자는 URL에서 유지한다.
- 앞선 관리자 세션은 화면 접근 제한과 실제 집계 API 403 FORBIDDEN을 확인했다.

## main 갱신과 디자인 차이

- 갱신 직전 `1e87599` → 기준 main `1d7d7a8`: `git diff -- apps/papers_web`는 비어 있다. 그 이전 집계 워커 브랜치 `ef4b0cf`와 비교해도 프론트 차이가 없다.
- 운영 papers-web Deployment 이미지 태그는 `de9dba4`. 해당 커밋과 `1d7d7a8` 사이 프론트 파일 차이도 없다. 이번 main 갱신으로 공통 디자인이 바뀌었다는 근거는 없다.
- 현재 작업 `f5b0e99`는 학습 로그 실제 API 전용 화면과 직원 생성 모달의 간격/버튼 폭을 변경했다. 공통 AppLayout/Sidebar/Dialog/tokens.css는 수정하지 않았다.
- 같은 브라우저 1920px 폭에서 로컬 화면 및 운영 `/login`에 적용된 공통 유틸리티를 측정했다. 양쪽 text-xs 11px, text-sm 13px, text-2xl 22px, h-11 44px, rounded-xl 12px, p-7 28px로 일치한다. 운영의 로그인 후 모든 화면을 직접 대조한 것은 아니다.
- 기존 코드에는 실제 로그인과 프리뷰가 서로 다른 컴포넌트를 렌더하는 경로가 있다:
  - CourseLogList: 로그인 시 ConnectedCourseList, 그 외 PreviewCourseLogList.
  - CourseAnalysis: 로그인 시 ConnectedImprovements, 그 외 분석 대시보드 Analysis.
  - DepartmentLibrary: authenticated 시 LibraryV2, 그 외 Library.
  - LearningDashboard: 이번 변경에서 server scope는 LiveLearningDashboard, preview는 기존 프리뷰 화면.
- 강좌 로그 분기는 앞선 PR #162(`ed4d550`, 12/16)에서 들어왔으며, 이번 pull의 변경은 아니다. API 연결 시 별도 UI를 만든 것이 디자인 일관성을 깨는 구체적인 지점이다. 사용자가 비교한 운영 세션/화면이 특정되지 않아 전반적인 차이가 모두 이 분기 때문이라고 단정하지 않는다.
- 이 조사에서는 디자인을 추가로 변경하지 않았다. 후속 수정은 기존 디자인 컴포넌트를 재사용하면서 실제 데이터/로딩/빈 상태를 주입하는 방향이 적절하다. API에 없는 분석 지표를 만들거나 프리뷰 수치로 대체해서는 안 된다.
