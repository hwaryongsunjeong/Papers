# LMS Web — 에듀페이퍼스

Papers와 분리된 학습자 웹이다. Next.js 16·React 19·Tailwind v4를 사용하며, 강좌 목록·상세는 [LMS API](../lms_api/README.md)의 실제 DB 조회 결과를 표시한다. 로그인·가입 없이 체험하는 미니 LMS다.

## 실행

```bash
pnpm --filter @papers/schemas build
pnpm --filter @papers/lms-web dev
```

기본 주소는 `http://localhost:3001`이다. 서버 전용 `LMS_API_URL` 기본값은 `http://127.0.0.1:4030`이다. `/api/catalog/*` 프록시는 categories/tracks 조회만 허용하며 쿠키를 전달하지 않는다. 10초 내 upstream 응답이 없으면 503을 반환한다. 프론트는 공유 Zod로 필터와 응답을 검증하고 장애 때 fixture로 대체하지 않는다.

기존 Papers 로컬 MySQL을 이용해 API와 웹을 함께 실행하는 방법은 API README의 `local-catalog.mjs`를 따른다. `format`·`lint`·`typecheck`·`test`·`build`로 검사한다.

## 화면 상태

| 화면      | 라우트                      | 상태                                                                                                    |
| --------- | --------------------------- | ------------------------------------------------------------------------------------------------------- |
| 강좌 목록 | `/courses`                  | API 연결. 검색(q: 제목·강사·태그), 과목(category_id), 난이도(difficulty), URL 유지, 로딩·빈 결과·재연결 |
| 강좌 상세 | `/courses/:id`              | API 연결. 소개·목표·대상·강사·섹션/영상/퀴즈 정보, 없는 강좌·오류 복구                                  |
| 내 학습   | `/courses?mine=1`           | 시연 모드. 브라우저에 저장한 진도와 기존 fixture 사용                                                   |
| 영상      | `/courses/:id/videos/:vid`  | 시연 플레이어. 90% 이상 보면 로컬 완료 처리                                                             |
| 퀴즈      | `/courses/:id/quizzes/:qid` | 시연 채점·해설. 백엔드 제출은 후속 작업                                                                 |
| 메인      | `/`                         | `/courses`로 이동                                                                                       |

- 카탈로그 카드의 수업 수·영상 시간은 DB 조회값이다. 가상 수강생 수·평점을 표시하지 않는다. 수강평이 없으면 “아직 수강평이 없어요”로 표시한다.
- 기존 영상/퀴즈·내 학습 화면은 `src/data/courses.ts`, `src/data/learner.ts`를 사용하는 시연 범위로 유지한다. 상세의 “학습 미리보기”로 접근하며 진도는 브라우저에만 저장됨을 안내한다. 실제 수강 등록이나 학습 이벤트 전송을 뜻하지 않는다.
- 카탈로그 API 응답에는 퀴즈 정답·해설이 없다. 기존 시연 퀴즈의 클라이언트 채점은 남아 있으며 실제 퀴즈 API 전환 때 제거해야 한다.
- 바둑이(`src/lib/assistant.ts`, `ASSISTANT_NAME`)는 현재 수업 기반의 연습용 응답이다. 학습자 선택·동의·진도·퀴즈 제출·수강평·챗봇 API는 후속 작업이다.
- 썸네일은 과목별 그라데이션과 아이콘이다. 등록되지 않은 과목·테마는 기본 아이콘/테마로 표시한다.

[연결 결정](../../tracks/fullstack/docs/adr/ADR-20261216-lms-catalog.md) · [SPEC](../../docs/SPEC.md)
