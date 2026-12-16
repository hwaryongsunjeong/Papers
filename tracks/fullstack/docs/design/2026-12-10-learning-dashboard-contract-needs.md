# 학습 로그 대시보드 — 계약 변경 필요 사항

> 상태: `[설계 필요]` — 제안이며 확정이 아니다. `contracts/`·백엔드·DB는 이번 작업에서 바꾸지 않았다.
> 대상 화면: `apps/papers_web/src/features/learning` (프리뷰 데이터로 동작, 서버 모드는 "연결하고 있어요" 안내만 표시)

## 1. 왜 필요한가

- 현재 `contracts/openapi/document.v1.json`에는 학습 로그 조회·학습 로그 문서 생성 API가 없다.
- 그래서 화면은 `LEARNING_API_READY = false`(`api/learning.ts`)로 두고, 서버 모드에서는 요청을 보내지 않는다.
- 화면이 기대하는 응답 모양은 Zod 스키마 `schemas/learning.ts`에 있다. 아래 제안은 그 모양을 기준으로 한다.

## 2. 제안 API (Document 서비스)

| 용도 | 메서드·경로 | 응답 스키마 |
|---|---|---|
| 집계 대시보드 | `GET /learning/dashboard` | `learningDashboardSchema` = `{ overview, learners }` |
| 학습자별 상세 기록 | `GET /learning/learner-details` | `learnerDetailsSchema` = `{ contents, learners }` |
| 통합본 문서 생성 | `POST /documents` (`type: lms_summary`) | 생성된 문서 id·제목 |
| 학부모용 문서 생성 | `POST /documents` (`type: lms_parent`) | 생성된 문서 id·제목 |

- 경로는 화면 상수 `learningPaths`와 맞춘 임시 이름이다. 실제 경로·버전은 계약 담당이 정한다.
- `overview`는 주차·트랙·난이도·기기 칸으로 미리 나눈 집계(`cells`)이고, 필터는 화면에서 그 칸을 골라 합친다. 그래서 현재 쿼리 키에는 필터가 없다. 학습자 수가 늘어 응답이 커지면 기간·트랙 필터를 쿼리 파라미터로 받고 키에 넣는 방식으로 바꾼다.
- `learner-details`는 학습자 화면·완료 목록·학부모용 리포트에서만 쓰므로 대시보드 응답 뒤에 따로 받는다. 규모가 커지면 `GET /learning/learners/{id}` 단건 조회로 나누는 것을 권한다.

## 3. 권한·보안 요구

- 서버가 직접 검사해야 한다: 서비스팀 직원·팀장만 조회·생성 가능, 대표·LAB팀은 거부. 화면의 프리뷰 신원 검사(`useLearningScope`)는 표시용일 뿐 권한을 대신하지 않는다.
- 응답에 원본 로그 행(`log_id`, 기기 원문 등)을 넣지 않는다. 학습자 식별자는 내부 ID만 쓰고 이름·연락처는 넣지 않는다.
- 학부모용 문서: 생성 요청 시 동의 여부(`consent`)를 함께 받되, 실제 발송 직전에 Document가 LMS 동의를 다시 확인한다(기획서 v8 정형 문서·메일).
- 정형 문서는 생성 즉시 승인 상태로 저장하고 수정할 수 없다(기획서 v8 `[확정]`).

## 4. 데이터 출처

- 원본은 LMS가 소유하고 Outbox·SNS·SQS로 Document에 사본을 보낸다(SPEC). 위 집계는 Document가 사본에서 계산한다.
- 프리뷰는 `__fixtures__/`의 시드 고정 가짜 로그(2025-01-01~02-28, 학습자 180명·콘텐츠 90개)를 브라우저에서 같은 방식으로 집계한다. 실제 데이터는 저장소에 없다.
- 데이터 신뢰도(`overview.quality`)는 중복·시간 역전·범위 밖 점수 같은 문제 로그 건수로 계산한다. 서버 집계에서도 같은 항목을 내려 주어야 화면 문구가 맞는다.

## 5. 결정이 필요한 것

1. 경로 이름·버전, 필터를 서버로 넘길지(규모 기준).
2. 학습자 상세를 일괄 응답으로 둘지 단건 조회로 나눌지.
3. 문서 생성 요청의 멱등 키와 실패 시 재시도 방식(현재 화면은 실패하면 입력을 유지하고 다시 누르게 한다).
4. CSV 저장: 지금은 프리뷰 로그 행을 화면에서 만든다. 실제로는 `GET /learning/logs.csv?from&to&...` 같은 서버 내보내기가 필요하며, 내보낼 열(원본 값 제외 범위)은 보안 담당과 정한다.
5. 응답에 더한 필드(12/15, PR #57 리뷰 반영): 화면 숫자를 CSV와 맞추려고 프리뷰 스키마(`schemas/learning.ts`)에 세 가지를 더했다. 서버 응답도 같은 정보를 내려 주어야 한다.
   - 학습자 요약 `cells`: 로그가 있는 [주차, 트랙, 난이도, 실제 기기] 조합. 필터별 활동 학습자·후보 목록을 센다(선호 기기가 아니라 실제 기기).
   - 학습자 상세 `contents`의 7번째 값: 첫 완료일(없으면 -1). 완료를 첫 완료일이 속한 기간에만 센다. 8번째 값(12/16 재리뷰 1번): 첫 완료 기기(없으면 -1). 기기 필터가 있을 때 완료 목록의 완료를 센다.
   - 학습자 상세 `contentDaily`: [날짜, 콘텐츠, 이벤트 수, 그날 최고 진도]. 개인 화면의 기간·트랙·난이도별 이벤트를 센다. 4번째 값은 12/15 5차 `/verify` M1 반영으로 더했다. 개인 화면 "멈춘 지점"을 기간 끝까지의 최고 진도로 센다.
     12/16 재리뷰 반영으로 [날짜, 콘텐츠, 이벤트 수, 그날 최고 진도, 기기, 그날 최고 단계]가 됐다. 한 행은 날짜·콘텐츠·기기 조합이다(가짜 데이터 2,707행 → 3,193행). 기기는 완료 목록의 시작 수(1번), 최고 단계는 개인 화면 콘텐츠 표의 기간 끝 단계(3번)에 쓴다.
   - 필터를 서버로 넘기게 되면(1번) 이 필드 대신 서버가 필터를 적용한 값을 내려 줄 수 있다.

## 6. 정형 문서 스냅샷 (12/16, 통합본·학부모용 문서 양식)

- 화면: 만들기 대화상자에서 만들 문서를 그대로 미리 보여 주고, 만들면 칸반 확정 열에 들어간다. 문서 화면과 대표 보고함은 저장된 스냅샷만으로 다시 그린다. 과목 분석 리포트(`lms_course`, `courseReport`)와 같은 방식이다.
- 프리뷰 저장: 부서 문서 저장소(`useDepartmentDocuments().createLearningReport`, 브라우저 세션 저장)에 `status: 확정`, `kind: lms_summary | lms_parent`, `learningReport`(스냅샷)로 넣는다. 로그인 세션이 있으면 저장소가 "아직 서버에 연결되지 않았어요"를 띄우고 저장하지 않는다.
- 스냅샷 모양은 Zod 스키마 `utils/reports.ts`의 `learningReportSchema`(`kind`로 나뉜다)를 기준으로 한다.
  - 통합본 `lms_summary`(12/16 대시보드 기준으로 바꿈): `generatedAt`, `range{from,to}`, `scope`(필터를 글로 쓴 범위), `view`(`overview`|`learner`), `kpis[{label,value,unit,foot,delta}]`(대시보드 핵심 지표 카드 문구 그대로), `insightsTitle`, `insights[{label,text,detail}]`(핵심 발견 문장), `tracks[{track,learners,started,completed}]`(시작·완료는 학습자·콘텐츠 쌍, 대시보드 완료율과 같은 값), `learners[{id,events,started,completed,quizzes,avgScore}]`(시작·완료는 완료 목록과 같은 기준), `notes[]`(계산 한계 안내).
  - 학부모용 `lms_parent`: `generatedAt`, `learnerId`, `consent`(생성 시점), `range`(그 학습자의 첫 기록일~마지막 기록일), `courses[{track,started,completed,avgProgress}]`(학습자 요약 `tracks`), `scores[{date,track,score}]`(학습자 상세 `scores`), `avgScore`, `summary`(한 줄 요약 문장). 원본 로그 필드(`log_id`·`content_id`·기기)는 넣지 않는다.
- 계산 기준(12/16 사용자 결정 가안: 대시보드를 토대로 자동 생성): 원본 로그가 아니라 대시보드가 받은 응답(`learningDashboardSchema`·`learnerDetailsSchema`)과 화면 계산(`overviewModel`·학습자를 골랐으면 `learnerModel`)으로 만든다. 그래서 문서 숫자는 만든 시점의 화면 숫자와 같고, 서버 응답이 이 스키마로 오면 그대로 동작한다. 통합본은 학습자 상세가 와야 만들 수 있다. 학습자별 퀴즈 열은 학습자 상세에 퀴즈 기기가 없어 기기 필터를 적용하지 못한다(문서 `notes`에 밝힘). 문서 구성·요약 문장 틀·기간 기준은 기획서 v8 기본값이라 코드에 `// DEFAULT:`를 남겼다.
- 결정이 필요한 것:
  1. 스냅샷을 Document가 만들지(요청에는 범위·학습자만), 웹이 만들어 보낼지. 기획서 v8은 Document가 사본으로 만든다고 적고 있어 전자를 권한다. 이 경우 위 모양은 응답·저장 모양의 제안이 되고, Document는 대시보드 응답과 같은 집계로 같은 숫자를 만들어야 한다. 학습자별 퀴즈 기기도 서버에서는 원본으로 셀 수 있다.
  2. 문서 본문(`body`) 대신 스냅샷 필드를 따로 저장할지(`lms_course`·`lab_report`와 같은 방식을 권한다).
  3. 통합본 학습자별 표에 학습자를 모두 넣을지(가짜 데이터 150명). 대표 보고용으로 길면 상위 N명 또는 강의별 요약만 둘지 정해야 한다.
