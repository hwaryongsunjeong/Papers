# SPEC — 서비스 경계와 기술 스택

## 최근 결정과 목표 구조

아래 결정은 [기획서 v8](product/Papers_기획서_v8.md)과 함께 현재 제품·서비스 경계의 기준이다. 기존 구현은 아직 이 목표와 다를 수 있다.

- `apps/papers_web`은 Papers 화면과 대시보드 3축(학습 로그·강의별 분석·AI Lab 보고서)이다. `apps/lms_web`은 아직 구현되지 않은 학습자 웹이다. 목표 서비스는 `apps/lms_api`, `apps/document`(및 SQS 비동기 워커 `doc_export`), `apps/identity`, `apps/omoki`, `apps/ailab`을 포함한다. `apps/lms_web`, `apps/lms_api`, `apps/omoki`, `apps/ailab`은 현재 초기 구성 단계다.
- Identity는 인증·계정·팀·역할을 관리한다. Document는 일반 문서와 대시보드 기반 정형 보고서 3축(① `lms_api` 기반 학습 로그 보고서 `lms_summary`/`lms_parent`, ② `lms_api` 기반 강의별 분석 보고서 `lms_course`, ③ `ailab` 기반 모델 평가 보고서 `lab_report`)의 생성·조회·승인 및 대시보드 집계(CQRS 2단계)를 담당한다. 무거운 PDF/CSV 내보내기(S3)와 학부모 메일 예약·수동 발송(SES)은 SQS 기반 비동기 워커(`doc_export`, NestJS)로 분리한다.
- 대표와 관리자는 동일 역할이며 별도 결정 전까지 한 명이다. 대표는 계정을 생성하고 승인된 모든 문서를 조회하지만 문서 작성과 승인은 하지 않는다. 팀장과 팀원은 자기 부서의 승인·미승인 문서를 조회하고 생성한다. 팀장은 자기 문서와 팀원 문서를 승인·반려할 수 있다. 서비스팀과 LAB팀으로 시작하며 팀 변경 방식은 미정이다.
- 정형 문서(학습 로그 보고서·강의별 분석 보고서·AI Lab 모델 평가 보고서)는 생성 즉시 승인된다. 학부모용 문서는 저장 후 예약 또는 수동 이메일 발송한다. `papers_web`은 발송 요청·상태 표시를 담당하고, `document` API는 요청 접수·예약·이력을 관리하며, SQS 비동기 워커(`doc_export`)가 실제 SES 발송과 PDF/CSV 내보내기(S3 업로드)를 실행한다. LMS 가입 시 학습자의 동의 체크를 현재 발송 조건으로 유지하며 실제 서비스의 동의 정책은 보안 측에서 검토한다. SES 사용, Route 53 DNS 활용 방향이며 Cognito는 사용하지 않는다. 발송 예약 및 전달·실패 처리 방식은 설계 필요다.
- 오목이는 승인 여부에 관계없이 문서를 검색 대상으로 삼고, 질문자의 문서 조회 권한에 맞는 본문만 검색 결과·모델 입력·답변 근거에 사용한다. 미승인 문서는 해당 부서만 접근하며 대표와 다른 부서는 접근할 수 없다. 권한 검증 실패 시 공개하지 않는다. 색인 갱신 방식과 추가 보안 가드레일은 설계 필요다.
- 바둑이는 LMS 학생 챗봇의 페르소나다. AI Lab은 바둑이에 사용할 후보 모델을 비교하고 결과를 보고서로 남긴다. 초기 화면은 미리 준비한 프롬프트 CSV를 선택하거나 사용자가 업로드해 세 모델을 비교한다. 모델은 A→B→C 순서로 하나씩 평가한다. 각 모델의 평가에는 동일한 초당 N건 요청 옵션과 맥락 유지·비유지 옵션을 적용한다. 맥락 유지 시 여러 대화를 구분하고 각 대화의 이전 내용만 유지하므로 대화가 진행되며 입력 길이가 늘어날 수 있다. 비유지 시 각 프롬프트를 독립적으로 처리한다. CSV 형식·대화 구분 방법·평가 데이터·지표·선정 기준 및 요청 제한의 세부 동작은 AI 담당이 정한다. 실행·설정은 YAML 중심으로 검토하고 필요한 실행 코드는 도구 선택 후 정한다.
- `tracks/ai`, `tracks/fullstack`, `tracks/infra`, `tracks/security`는 팀 문서와 정책을 위한 경로다. 애플리케이션 코드는 `apps/`에 둔다. 애플리케이션 코드와 인프라 코드는 트랙 아래에 두지 않는다.



## 인프라 아키텍처

배포·데이터·비용 절감·GPU 배치와 검증 기준은 [Papers v8 인프라 아키텍처](../tracks/infra/docs/architecture-v8.md)를 따른다.

## 불변 규칙

> 이 문서의 확정 스택에서 벗어나려면 ADR을 먼저 작성하고 팀장 승인을 받는다. 설계 필요 항목은 담당자와 합의한 뒤 구현한다.

> **기준 기획서**: [Papers 기획서 v8](product/Papers_기획서_v8.md). 현재 구현과의 차이는 [v8 전환 현황](product/v8-transition.md)을 따른다. 기획서는 기술 스택을 정하지 않는다.

## 학부모 메일 동의와 발송

- LMS는 학습자 동의 정보의 원본을 소유하며 동의 변경을 이벤트로 Document에 전달한다. Document의 사본은 예약·화면에 활용한다.
- Document는 수동·예약 발송 요청을 접수해 SQS로 위임하고, `doc_export` 비동기 워커가 발송 직전에 LMS API로 현재 동의를 확인한다. 동의하지 않은 경우 보내지 않고 상태를 기록해 사용자에게 동의가 없음을 알린다.
- 동의 확인을 할 수 없거나 발송에 일시적 오류가 생기면 발송을 보류하고 제한된 횟수로 재시도한다. 재시도 후에도 해결되지 않으면 실패 상태를 기록하고 사용자에게 오류를 표시한다. 확인할 수 없는 상태를 동의 거부로 표시하지 않는다.
- 예약 발송의 실패 알림 방식, 재시도 횟수·간격, LMS의 동의 변경과 전송 사이의 경합 처리는 설계 필요다.

대시보드 보고서(`lms_course`)의 근거·제안 문장은 LLM 게이트웨이의 `papers-report-generator`(자체 서빙 vLLM)로 생성한다. 수강평 감정 분석은 `lms_api`가 외부 LLM API로 수행한다(보안 승인). 이미지 처리 필요 여부는 미정이다.

## AI Lab 결과와 문서 경계

- `ailab`은 모델 비교 실험의 결과를 소유한다. 바둑이에 적용할 모델은 담당자가 선정하며 자동 교체하지 않는다. LMS에 적용하는 구체적인 방법은 설계 필요다.
- 보고서 생성 요청 시 AI Lab의 결과를 Document에 전달하고, `document`가 보고서를 생성·소유한다.
- 실행 기록은 사용자별 최근 실행 1건만 `ailab` 스키마에 남긴다. 새 실행을 시작하면 그 사용자의 이전 실행·LLM 응답 상세·지표를 지운다. 이전 실행이 아직 실행 중이면 새 실행을 시작할 수 없다. 보고서는 최근 완료된 실행으로만 만들며, 범위별(모델 비교 1건, 모델 1개 평가 A·B·C 각 1건) 최대 4건이다 `[확정]`.
- 보고서 요청 시 `ailab`이 보고서 데이터를 Outbox → SNS → SQS로 Document에 보내고, Document는 요청 ID(실행 + 범위)당 문서를 한 번만 만든다. 응답 원문 전체는 메시지 한도(256KB)를 넘을 수 있으므로 보고서 데이터에는 모델별 지표와 대표 응답(모델별 기본 최대 3건)만 담는다 `[확정]`.
- 결과 전달 계약의 필드 수준, 실패·재시도 처리는 AI 담당과 관련 서비스 담당이 설계한다.

## 오목이 검색과 가드레일

- Document는 문서 생성·변경과 Outbox 이벤트를 같은 DB 트랜잭션에 기록하고 SNS·SQS로 오목이에 전달한다. 오목이는 이벤트를 소비해 외부 임베딩 모델을 사용하고 Kubernetes Pod의 Qdrant 검색 인덱스를 갱신한다. 실패 처리에는 DLQ를 사용한다. 중복·순서 뒤바뀜 처리, DLQ 재처리, 삭제·권한 변경 전파와 이벤트 계약은 설계 필요다.
- 보안 담당은 사용자별 문서 조회 권한, 잘못된 입력과 출력(예: 욕설) 필터링 등을 포함하는 가드레일을 설계한다. 오목이 답변 모델에 추가 페르소나를 적용해 LLM 가드레일로도 사용한다. 오목이 모델은 GPU Spot에서 vLLM으로 서빙한다.
- 외부 임베딩 API와 자체 서빙 가드레일에 전달할 데이터 범위 및 권한 검증 위치·방식은 보안 담당이 정한다. 문서 조회 권한에 맞는 내용만 답변 근거로 사용하고 권한 확인이 실패하면 공개하지 않는다.

## 학습 로그 경계

- 각 백엔드 서비스는 같은 MySQL 인스턴스에서 자기 스키마와 전용 계정을 사용하며 다른 서비스 스키마에 직접 접근하지 않는다.
- `lms_api`가 학습 로그·별점·강의평·감정 분석 결과·퀴즈 응답 원본과 강좌·섹션·콘텐츠·학습자·보호자 동의를 같은 `lms` 스키마 1개에 소유한다. 학습 로그 테이블은 필수 10개 항목(`log_id`, `event_time`, `user_id`, `content_id`, `event_name`, `progress_status`, `score`, `schema_version`, `batch_id`, `device_os`)을 반드시 포함하고 분석용 컬럼을 더한다 `[확정]`.
- `lms_api`는 대시보드에 필요한 내용만 사실 단위 메시지 4종(학습 로그, 재생·응답 상세, 수강평, 기준 정보)으로 나눠 보낸다. 재생·응답 상세는 양이 많아 SNS 필터 정책으로 별도 SQS 큐를 쓴다. `document`는 받은 내용만 같은 `document` 스키마에 사본으로 한 번 저장해 학습 로그 보고서(`lms_summary`/`lms_parent`, 같은 학습 로그 사본 테이블 사용)와 강의별 분석 보고서(`lms_course`)에 활용한다. 대시보드를 볼 때 `lms_api`를 호출하지 않는다 `[확정]`. 메시지별 내용은 [인프라 아키텍처](../tracks/infra/docs/architecture-v8.md)의 「서비스 데이터와 이벤트 흐름」을 따른다.
- `lms_course` 미리보기 창을 열면 `document`가 집계 숫자와 생성 문장을 보고서 초안으로 저장한다. 같은 사용자·강좌·기간이고 집계 갱신 시각이 같으면 초안을 재사용하고, "문서로 만들기"는 초안을 그대로 확정 문서로 옮긴다. 쓰지 않은 초안은 24시간 뒤 지운다 `[확정]`.
- `document` 서비스 내부에는 **CQRS 2단계**를 적용한다: ① 코드 레벨에서 쓰기(`CommandService`)와 조회(`QueryService`) 분리, ② 같은 MySQL `document` 스키마 안에 원본 사본 테이블 외 보고서 목적별 사전 집계 테이블(학습자별·강의별 통계 등) 유지. (물리 DB 분리나 Event Sourcing은 적용하지 않는다.)
- LMS에서 Document로 로그·강의 평가 데이터를 전달할 때 Outbox와 SNS·SQS를 사용한다. LMS는 원본 데이터와 Outbox 이벤트를 같은 DB 트랜잭션에 기록한다. 이벤트 중복을 로그 ID로 처리하며 전달 지연을 허용한다. 이벤트 소비 실패는 DLQ를 사용하는 전방 복구(Outbox + 멱등성 + DLQ)로 처리하며, 보상 트랜잭션이 필요한 도메인이 아니므로 Saga 패턴은 사용하지 않는다. 재시도·DLQ 처리·재처리·과거 데이터 동기화와 이벤트 계약의 세부 사항은 풀스택이 설계한다.

## 서비스와 데이터 소유권

SSR 웹은 별도 배포한다. 업무 서비스는 Identity·Document·오목이·AI Lab·미니 LMS다. API·워커·모델 서버는 각각 필요한 단위로 배포한다.

| 서비스 | 코드 경로 | 책임 | 소유 데이터 |
|---|---|---|---|
| Identity | `apps/identity` | 계정, 로그인, 임시 비밀번호·초기화, 부서(서비스팀·LAB팀)·역할(`CEO`/`LEAD`/`STAFF`). 회원가입은 없다 `[확정]` | MySQL `identity` |
| Document | `apps/document` | 템플릿·보고서 양식, 문서(`general`/`lms_summary`/`lms_parent`/`lms_course`/`lab_report`), 4단계 칸반(작성·검토·확정·반려), 승인·반려, 부서·대표 조회 권한, 감사 이력, 학부모 전송·내보내기 요청 접수 및 이력, LMS 메시지 사본 및 대시보드 집계(CQRS 2단계), `lms_course` 보고서 초안 | MySQL `document` (LMS 메시지 사본 + 대시보드 집계 테이블) |
| Doc Export 워커 | `apps/document` 내 워커 진입점 또는 별도 앱 (`[설계 필요]`) | SQS 기반 비동기 워커(NestJS). PDF/CSV 렌더링 및 비공개 S3 업로드, 학부모 메일 예약·수동 발송(발송 직전 LMS API 동의 확인 후 SES 발송, 재시도·DLQ) | 비공개 S3 내보내기 산출물 (`document` 상태 갱신) |
| RAG | `apps/omoki` | 검색·답변 API, 검색·권한 로직, 인덱싱 워커, 대화 이력·답변 근거 | MySQL `rag`(인덱스 상태·대화 이력), Qdrant 검색용 인덱스 |
| 미니 LMS | `apps/lms_web`, `apps/lms_api` | 로그인·계정 인증 없이 데모 학습자 프로필 선택으로 강좌·영상·퀴즈·별점·강의평·동의 체크 체험, 학습 로그·강의 평가 데이터 전송. Papers와 분리된 별도 사이트이며 학습자 프로필을 따로 소유한다 `[확정]`. 수강평 감정 분석(외부 LLM API)을 수행한다. 배포 단위·코드 담당 `[설계 필요]` | MySQL `lms` (단일 스키마) |
| AI LAB | `apps/ailab` (목표; 아직 미구현) | AI LAB 실행(실행·모델 슬롯·모델 로드 기록·LLM 응답 상세·지표, 사용자별 최근 실행 1건), 보고서 요청, 모델 어댑터(초기 mock). AI LAB은 별도 서비스이며 학습 로그 원본은 LMS, Papers용 사본은 Document가 소유한다 | MySQL `ailab` |

- 외부 사용자 요청은 CloudFront VPC origin → 사설 NLB → Istio Ingress를 거쳐 SSR 웹 또는 해당 업무 API의 사용자용 경로로 간다. 내부 API, 워커, Qdrant, 모델 서버는 내부 경로에서 접근한다. 외부 TLS 종료, 인증·세션 방식과 서비스별 L7 정책은 `[설계 필요]`다.
- 업무 서비스는 하나의 RDS MySQL 인스턴스를 쓰되 자기 스키마와 별도 계정으로만 접근한다. 서비스 간 직접 조회·JOIN·외래 키 참조를 금지한다. 같은 스키마 안의 테이블끼리는 외래 키를 둘 수 있다. 모든 테이블에 ID와 `created_at`·`updated_at`을 두고, 한 번 쓰고 고치지 않는 테이블(로그·이력·Outbox)은 `created_at`만, 사람이 만들거나 고치는 테이블은 `created_by`를 둔다 `[확정]`. 업무 동기 호출은 REST/OpenAPI, 비동기 이벤트는 SNS·소비자별 SQS를 사용하며 생산 서비스가 Outbox를 소유한다.
- LMS는 학습 로그를 Outbox·SNS·SQS로 Document에 전달한다. 학습자 이름과 보호자 이메일·동의는 기준 정보 메시지로 동기화한다. Papers는 LMS DB를 직접 조회하지 않고, 학습자 이름·부모 이메일·동의 여부의 사본만 읽는다. `log_id`가 같으면 중복 저장을 막는다(멱등) `[확정]`. 외부 AI 모델은 백엔드 서버(Papers 서비스, 수강평 감정 분석은 `lms_api`)에서만 호출하고 키를 브라우저에 두지 않는다 `[확정]`.
- Identity는 사용자·팀·역할 사실을 소유하고 API로 제공하며 Document는 이를 확인해 문서 권한을 최종 판단한다. 사용자 ID는 인증된 요청과 연결해 검증하며, Identity를 확인할 수 없으면 문서 조회·변경을 거부하고 일시적 서비스 오류를 반환한다. Istio와 OpenTelemetry를 구성해 서비스 간 호출 및 장애 원인을 추적한다. 인증 정보 전달의 구체적 방식과 호출 최적화는 설계 필요다. 오목이는 문서 조회 권한에 맞는 본문·출처만 답변 근거로 사용한다. 권한 확인 방식은 보안 담당이 설계하며, 확인에 실패하면 내용을 반환하지 않는다.
- Document의 Outbox 이벤트는 SNS·SQS를 통해 오목이에 전달한다. 인덱서의 문서 원문 접근과 스냅샷 정책은 설계 필요다.
- 교차 트랙 연동의 공통 입출력 예시는 풀스택이 작성하고 참여 트랙이 검증한다. 서비스별 테이블·컬럼은 [DB 스키마](product/db-schema-v8.md)를 따른다. 공개·내부 OpenAPI와 이벤트 계약은 [contracts](../contracts/README.md)에 둔다. 실제 URL·필드·오류 및 이벤트 스키마는 `[설계 필요]`다.

## 기술 스택

| 영역 | 경로 | 스택 | 상태 |
|---|---|---|---|
| SSR 웹 | `apps/papers_web` | Next.js 16(App Router)·React 19. 스타일은 Tailwind CSS v4와 shadcn/ui(`radix-ui`)([ADR-103](../tracks/fullstack/docs/adr/ADR-103-tailwind-shadcn.md)), 아이콘은 lucide-react([ADR-103](../tracks/fullstack/docs/adr/ADR-103-lucide.md)), 모션은 GSAP과 Radix 열림·닫힘용 tw-animate-css([ADR-103](../tracks/fullstack/docs/adr/ADR-103-gsap-ui-motion.md)), 차트는 shadcn chart(Recharts, [ADR-20261212](../tracks/fullstack/docs/adr/ADR-20261212-shadcn-chart-recharts.md)) | `[확정]` |
| 웹 상태·검증 | `apps/papers_web` | 서버에서 받는 데이터는 TanStack Query(`queryOptions`, 사용자별 키, 쓰기는 `useApiMutation`). 한 화면 안의 상태는 React 기본 상태(`useState`·`useReducer`). 여러 화면이 함께 쓰는 UI 상태와 브라우저 저장소 접근은 Zustand로 한곳에 모은다. Context는 값 주입에만 쓴다. API 응답은 zod로 검사한다([ADR-20261208](../tracks/fullstack/docs/adr/ADR-20261208-web-foundation.md)) | `[확정]` |
| 블록 에디터 | `apps/papers_web` | BlockNote 코어, XL 패키지 금지 | `[확정]` |
| Identity·Document API | `apps/identity`, `apps/document` | NestJS (기존 TS 백엔드 기준) | `[확정]` |
| TS 공통 | `apps/*`, `packages/*` 내 TS 프로젝트 | pnpm, TypeScript ~6.0.3, Vitest, Prettier (`singleQuote`, `trailingComma: all`) | `[확정]` |
| TS 린트 | `apps/papers_web` 및 TS 백엔드·공유 패키지 | 웹은 ESLint (`eslint-config-next`), 나머지는 oxlint (`--deny-warnings`) | `[확정]` |
| TS 공유 스키마 | `packages/schemas` | zod, tsup, 워크스페이스 의존성 | `[확정]` |
| 데이터·이벤트 | 각 서비스, `infra/` | RDS MySQL, S3, Qdrant, SNS·SQS·Outbox | `[확정]` |
| 오목이 임베딩·가드레일 | `apps/omoki`, `infra/` | OpenAI Embeddings API, GPU Spot의 오목이 vLLM과 가드레일 페르소나. 세부 구성은 보안·인프라가 설계 | `[설계 필요]` |
| 인프라·배포 | `infra/`, `.github/` | AWS N. Virginia(`us-east-1`)·EKS, Terraform·CodeBuild, CloudFront VPC origin·사설 NLB·Istio Ingress Gateway, Istio Ambient mTLS, GitHub Actions·ECR·Argo CD, GPU Spot 노드 관리용 Karpenter. KEDA는 필요한 경우 선택 적용. 배포 소스는 `main` | `[확정]` |
| 관측 | `infra/`, 각 서비스 | OpenTelemetry, Prometheus, Grafana, Alloy, Loki, Tempo | `[확정]` |
| 미니 LMS 웹 | `apps/lms_web` | papers_web과 같은 Next.js 16·React 19, Tailwind CSS v4, lucide-react. 새 라이브러리 없음([ADR-20261211](../tracks/fullstack/docs/adr/ADR-20261211-lms-web-stack.md)) | `[확정]` |
| 미니 LMS API | `apps/lms_api` | 프레임워크·저장소는 기획서가 정하지 않음. 리포지토리 기존 TS 스택(pnpm, NestJS)을 따르되 새 기술 도입은 ADR + 팀장 승인 | `[설계 필요]` |
| 내보내기·학부모 메일 워커 | `doc_export` (NestJS 비동기 워커) | SQS 소비(`@ssut/nestjs-sqs` 등) + 예약 스케줄러(`@nestjs/schedule`), PDF/CSV S3 업로드, SES 발송 및 재시도·DLQ. `apps/document` 멀티 엔트리포인트 vs 별도 앱 구조와 세부 계약은 설계 필요 | `[설계 필요]` |
| AI LAB 모델 연동 | `apps/ailab` | YAML 모델 설정과 vLLM/Kubernetes 교체 기본안. 실험 실행·지표·서비스 승격 세부는 AI 담당이 설계. Kubeflow·KServe는 제외 | `[설계 필요]` |
| 오목이 구현 | `apps/omoki` | 서비스 프레임워크, 임베딩 모델·차원과 서빙 런타임 | `[설계 필요]` |
| 문서 저장·DB | `apps/document`, 각 서비스 | 내보내기 재생성과 S3 산출물·presigned URL 재사용의 성능 비교. 편집 원본 형식, ORM, SQL 적용 방식은 설계 필요 | `[설계 필요]` |

v8 전환에 따라 이전 회사·스페이스·대표·관리자 다중 역할 모델(`policy_version=2`, 정책 v1.3)은 새 부서·3역할 모델로 대체할 예정이다. DB 스키마와 공개 API 계약이 바뀌므로 구현 전에 ADR과 팀장 승인이 필요하다 `[설계 필요]` — 상세는 [v8 전환 현황](product/v8-transition.md).

[기존 메모리 저장소 ADR](../tracks/fullstack/docs/adr/ADR-12-in-memory-storage.md)은 초기 프로토타입 기록이다. 서비스 대상 저장소는 위 표를 따르고, [BlockNote ADR](../tracks/fullstack/docs/adr/ADR-12-block-editor.md)의 편집 원본 저장 모델은 새 계약에서 재검토한다. PII 마스킹, 이중 리스크 스코어링, LLM-judge·메타평가의 유지 범위·소유권 및 문서·목차 요약 담당은 `[설계 필요]`로 둔다.

## 디자인 작업 스킬

화면을 만들거나 다듬을 때 쓰는 Claude 스킬이다. 스킬은 작업 도구일 뿐이고, 결과물은 위 기술 스택과 기존 디자인 언어를 따른다. `[확정]`

| 스킬 | 언제 쓰나 |
|---|---|
| `unslop` | 화면에서 AI가 만든 티(인사말 제목, 느낌표, 영문 대문자 라벨, 장식 그라데이션·빛 번짐, 들쭉날쭉한 여백 등)를 찾아 고칠 때. 디자인이 잡힌 화면은 "가벼운 수정" 모드로 점검에서 나온 것만 고친다 |
| `ui-ux-pro-max` | 새 화면·컴포넌트의 색·글꼴·레이아웃·간격을 정하거나 디자인 시스템 토큰을 정리할 때 |
| `web-design-guidelines` | 만든 화면을 접근성·사용성 기준으로 점검할 때(키보드 초점, 대비, 폼, 동작 피드백 등) |

- **우선순위:** 사용자의 지시 → 기존 디자인 언어(`--pb-*` 토큰, shadcn 컴포넌트, GSAP 모션, 와인색 브랜드, 기존 화면 구조) → 스킬의 제안. 스킬이 기존 디자인과 다른 색·글꼴·레이아웃을 제안하면 따르지 않는다.
- **새 기술:** 스킬이 SPEC에 없는 라이브러리·폰트·이미지 생성 서비스를 쓰자고 하면 ADR과 팀장 승인을 거친다.
- **쓰지 않는 스킬:** `taste-skill`, `frontend-design`은 기존 디자인 언어와 다른 스타일을 새로 만드는 쪽이라 이 프로젝트에서는 쓰지 않는다.

## 검사 명령

실행 프로젝트는 `format` / `lint` / `typecheck` / `test` / `build` 검사 인터페이스를 제공한다. README만 있는 서비스의 검사는 미정의로 보고한다. 실행과 리뷰 기준은 [워크플로우 §6·§11](../tracks/fullstack/docs/workflow.md)을 따른다.
