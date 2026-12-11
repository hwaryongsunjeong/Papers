# LMS Web — 에듀페이퍼스

Papers와 분리된 학습자 웹 애플리케이션이다. 화면 이름은 **에듀페이퍼스**이며, Papers를 쓰는 회사가 운영하는 가상의 LMS 사이트를 흉내 낸다.

- 로그인·가입, 강좌 목록·상세, 영상·퀴즈 화면을 제공한다. 지금은 로그인된 학습자(`learner01`, "학습자 1")를 가정한 더미 데이터 화면이다.
- 바둑이는 학생 학습 도우미 챗봇의 페르소나다. 응답에는 AI Lab에서 평가한 후보 모델 중 담당자가 선정한 모델을 사용한다. 자동 교체하지 않으며 LMS 적용 방법은 설계 필요다.
- 학습자 인증·데이터와 학습 로그 처리는 [LMS API](../lms_api/README.md)를 사용한다(아직 연결하지 않음).
- 가입 시 학습 데이터의 부모(보호자) 전달 동의 체크를 받는다. 현재 동의 처리 방식은 데모 기준이며 실서비스 정책은 보안 측에서 검토한다.

## 실행

```bash
pnpm --filter @papers/lms-web dev   # http://localhost:3001
```

스택은 papers_web과 같은 Next.js 16·React 19·Tailwind v4다([ADR-20261211](../../tracks/fullstack/docs/adr/ADR-20261211-lms-web-stack.md)). 검사는 `format`·`lint`·`typecheck`·`test`·`build` 스크립트를 쓴다.

## 화면

| 화면 | 라우트 | 상태 |
| --- | --- | --- |
| 강좌 목록 | `/courses` | 구현(더미). 배너, 이어서 학습하기, 카테고리·난이도·정렬, 검색(`?q=`), 내 학습(`?mine=1`) |
| 강좌 상세 | `/courses/:id` | 구현(더미). 소개·커리큘럼("수업 영상"·"퀴즈" 탭)·수강평, 수강 카드 |
| 영상 | `/courses/:id/videos/:vid` | 구현(더미 플레이어). 90% 이상 보면 학습 완료 |
| 퀴즈 | `/courses/:id/quizzes/:qid` | 구현. 객관식 5문항, 제출 후 점수·해설 |
| 메인 | `/` | `/courses`로 이동(메인 화면은 다음 단계) |
| 로그인·가입 | `/login`, `/signup` | 미구현 |

## 더미 데이터

- `src/data/courses.ts`: 강좌 6개. 강좌마다 영상 2개·퀴즈 2개, 퀴즈마다 객관식 5문항(기획서 기본값). 기본값은 강좌 3개이지만 목록 화면을 위해 6개를 둔다.
- `src/data/learner.ts`: 로그인 학습자와 수강 현황.
- 썸네일은 외부 이미지 없이 과목별 그라데이션과 아이콘으로 그린다.
- 학습 완료 표시는 백엔드 연결 전까지 브라우저 `localStorage`(`edupapers-completed`)에 둔다.
- 학습 로그 이벤트(`course_start`·`video_start`·`progress_update`·`quiz_submit`) 전송은 LMS API 연결 때 붙인다.

공통 기준은 [SPEC](../../docs/SPEC.md), 초기 기획은 [기획서 v8](../../docs/product/Papers_기획서_v8.md)을 참고한다.
