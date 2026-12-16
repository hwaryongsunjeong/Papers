# LMS Web — 에듀페이퍼스

Papers와 분리된 학습자 웹이다. Next.js 16·React 19·Tailwind v4를 사용하며, 강좌 목록·상세는 [LMS API](../lms_api/README.md)의 실제 DB 조회 결과를 표시한다. 로그인·가입 없이 체험하는 미니 LMS다.

## 실행

```bash
pnpm --filter @papers/schemas build
pnpm --filter @papers/lms-web dev
```

기본 주소는 `http://localhost:3001`이다. 서버 전용 `LMS_API_URL` 기본값은 `http://127.0.0.1:4030`이다. `/api/catalog/*` 프록시는 categories/tracks/learners와 학습자별 enrollments 조회만 허용하며 쿠키를 전달하지 않는다. 10초 내 upstream 응답이 없으면 503을 반환한다. 프론트는 공유 Zod로 필터와 응답을 검증하고 장애 때 fixture로 대체하지 않는다.

기존 Papers 로컬 MySQL을 이용해 API와 웹을 함께 실행하는 방법은 API README의 `local-catalog.mjs`를 따른다. `format`·`lint`·`typecheck`·`test`·`build`로 검사한다.

## 화면 상태

| 화면      | 라우트                      | 상태                                                                                                    |
| --------- | --------------------------- | ------------------------------------------------------------------------------------------------------- |
| 강좌 목록 | `/courses`                  | API 연결. 검색(q: 제목·강사·태그), 과목(category_id), 난이도(difficulty), URL 유지, 로딩·빈 결과·재연결 |
| 강좌 상세 | `/courses/:id`              | API 연결. 소개·목표·대상·강사·섹션/영상/퀴즈 정보, 없는 강좌·오류 복구                                  |
| 내 학습   | `/courses?mine=1`           | API 연결. 선택한 학습자의 수강·진도·완강 현황                                                           |
| 영상      | `/courses/:id/videos/:vid`  | 시연 플레이어. 90% 이상 보면 로컬 완료 처리                                                             |
| 퀴즈      | `/courses/:id/quizzes/:qid` | 시연 채점·해설. 백엔드 제출은 후속 작업                                                                 |
| 메인      | `/`                         | `/courses`로 이동                                                                                       |

- 카탈로그 카드의 수업 수·영상 시간은 DB 조회값이다. 가상 수강생 수·평점을 표시하지 않는다. 수강평이 없으면 “아직 수강평이 없어요”로 표시한다.
- 상단에서 체험 학습자를 선택하면 내 학습·이어서 학습·상세 진도가 함께 바뀐다. 선택은 새로고침과 다른 탭에 유지된다. 수강 없음과 조회 실패를 구분하고 실패한 조회는 재시도할 수 있다.
- 내 학습과 상세의 진도는 DB 기록이다. 학습 미리보기의 콘텐츠/채점은 기존 fixture이며, 새로 완료한 수업만 학습자별 localStorage에 저장한다. 이 기록은 내 학습의 API 진도에 합산하지 않는다. 학습자를 바꾸면 플레이어·퀴즈 상태도 초기화한다. 기존 공용 완료 기록은 소유자가 불명확해 이관하지 않는다.
- 카탈로그 API 응답에는 퀴즈 정답·해설이 없다. 기존 시연 퀴즈의 클라이언트 채점은 남아 있으며 실제 퀴즈 API 전환 때 제거해야 한다.
- 바둑이(`src/lib/assistant.ts`, `ASSISTANT_NAME`)는 현재 수업 기반의 연습용 응답이다. 동의 변경·학습 완료 전송·퀴즈 제출·수강평·챗봇 API는 후속 작업이다.
- 썸네일은 과목별 그라데이션과 아이콘이다. 등록되지 않은 과목·테마는 기본 아이콘/테마로 표시한다.

[연결 결정](../../tracks/fullstack/docs/adr/ADR-20261216-lms-catalog.md) · [SPEC](../../docs/SPEC.md)
