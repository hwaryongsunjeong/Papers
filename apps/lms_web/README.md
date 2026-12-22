# LMS Web — 에듀페이퍼스

[로컬 실행 및 역할별 시연](../../README.md) · [환경 변수](../../.env.example) · [OpenAPI](../../contracts/openapi/lms.v1.json)

인증 없는 `GET /health`에서 웹 프로세스 응답을 확인한다. 정상 응답은 HTTP 200과 `status`, `timestamp`다. 아래 OUTDATED 절은 이전 버전 참고용이다.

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
| 영상      | `/courses/:id/videos/:vid`  | JS 강좌는 MP4, 나머지는 시연 플레이어. 재생 위치 90%에서 완료 처리                                      |
| 퀴즈      | `/courses/:id/quizzes/:qid` | 서버 제출·채점·해설, 실패 재시도                                                                        |
| 메인      | `/`                         | `/courses`로 이동                                                                                       |

- 카탈로그 카드의 수업 수·영상 시간은 DB 조회값이다. 가상 수강생 수·평점을 표시하지 않는다. 수강평이 없으면 “아직 수강평이 없어요”로 표시한다.
- 상단에서 체험 학습자를 선택하면 내 학습·이어서 학습·상세 진도가 함께 바뀐다. 선택은 새로고침과 다른 탭에 유지된다. 수강 없음과 조회 실패를 구분하고 실패한 조회는 재시도할 수 있다.
- 내 학습과 상세의 진도는 DB 기록이다. 학습 콘텐츠와 채점은 API를 사용하고 새 완료·진도는 서버에 저장한다. 학습자를 바꾸면 플레이어·퀴즈 상태도 초기화한다. 기존 공용 완료 기록은 소유자가 불명확해 이관하지 않는다.
- 카탈로그 API 응답에는 퀴즈 정답·해설이 없다. 정답·해설은 실제 제출 성공 후에만 반환한다.
- 바둑이(`src/lib/assistant.ts`, `ASSISTANT_NAME`)는 현재 수업 기반의 연습용 응답이다. 동의 변경·학습 완료·퀴즈 제출은 API에 연결했다. 수강평도 작성·수정·조회 API에 연결했다. 챗봇 API는 후속 작업이다.
- 썸네일은 과목별 그라데이션과 아이콘이다. 등록되지 않은 과목·테마는 기본 아이콘/테마로 표시한다.

[연결 결정](../../tracks/fullstack/docs/adr/ADR-20261216-lms-catalog.md) · [SPEC](../../docs/SPEC.md)

내 학습(`/courses?mine=1`)의 보호자 동의 설정은 선택 학습자에만 적용한다. 저장 실패 시 선택/요청 ID를 유지하고, 버전 충돌 시 최신 정보를 다시 불러온다. 보호자 이메일은 마스킹한다. 실제 메일 발송 기능은 Document 후속 범위다.

강좌 상세 수강평은 선택한 학습자의 수강 기록이 있어야 작성할 수 있다. 정수 별점 1~5와 본문 1~2000자, 강좌당 한 후기를 저장한다. 실패 시 입력/요청 ID 유지, 버전 충돌 재조회, 목록 정렬·커서 페이지를 제공한다. 평균·개수는 서버 집계다.

## JavaScript Basic 영상

`js-basic` 수업은 `/videos/js-basic/<content_id>.mp4`를 사용한다. 운영에서는 CloudFront가 비공개 S3에서 영상을 가져온다. 로컬에서는 `public/videos/js-basic/`에 같은 이름으로 파일을 둔다. 영상은 Git과 런타임 이미지에 넣지 않는다.

웹 배포 전에 `/videos/js-basic/js-basic-v01.mp4`에 대한 Range 요청이 HTTP 206과 `video/mp4`를 반환하는지 확인한다. 로컬 학습 기록을 저장하려면 `http://localhost:3001`로 접속한다.
