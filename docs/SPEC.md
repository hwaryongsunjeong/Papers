# SPEC — 서비스 경계와 기술 스택

## 불변 규칙

> 이 문서의 확정 스택에서 벗어나려면 ADR을 먼저 작성하고 팀장 승인을 받는다. 설계 필요 항목은 담당자와 합의한 뒤 구현한다.

> **기준 기획서**: [Papers 기획서 v7](product/Papers_기획서_v7.md). 아래 표는 v7 기준으로 고쳤고, 현재 구현과 다른 부분은 [v7 전환 현황](product/v7-transition.md)에 모았다. 기획서는 기술 스택을 정하지 않으므로 이 문서의 스택 표가 계속 기준이다.

## 서비스와 데이터 소유권

SSR 웹은 별도 배포한다. 업무 서비스는 Identity·Document·RAG·미니 LMS이며 ABSA는 v7에 언급이 없어 보류한다. API·워커·모델 서버는 각각 필요한 단위로 배포한다.

| 서비스 | 코드 경로 | 책임 | 소유 데이터 |
|---|---|---|---|
| Identity | `apps/identity` | 계정, 로그인, 임시 비밀번호·초기화, 부서(서비스팀·LAB팀)·역할(`CEO`/`LEAD`/`STAFF`). 회원가입은 없다 `[확정]` | MySQL `identity` |
| Document | `apps/document` | 템플릿·보고서 양식, 문서(`general`/`lms_summary`/`lms_parent`/`lab_report`), 5단계 칸반, 승인·반려, 부서·대표 조회 권한, 감사 이력, 학부모 전송 기록 | MySQL `document`, S3 확정 문서 스냅샷 |
| RAG | `apps/rag` | 검색·답변 API, 검색·권한 로직, 인덱싱 워커 | MySQL `rag`, Qdrant 검색용 인덱스 |
| 미니 LMS | `apps/lms` | 학습자 가입·로그인, 강좌·영상·퀴즈, 학습 로그 전송. Papers와 분리된 별도 사이트이며 학습자 계정(`learners`)을 따로 소유한다 `[확정]` 배포 단위·코드 담당 `[설계 필요]` | MySQL `lms` (`[설계 필요]`) |
| 학습 로그·AI LAB | `[설계 필요]` | 수집 API(`POST /api/ingest/learning-logs`, `/api/ingest/learners`), 학습 로그 저장·CSV, AI LAB 실행(`lab_runs`·`lab_run_cards`), 모델 어댑터(초기 mock). 소속 서비스(Document 확장 또는 별도)는 정하지 않았다 | `[설계 필요]` |
| ABSA | `apps/absa` | Steam 리뷰 수집·분석·집계. v7에 언급이 없어 **보류**(폐기 아님, 결정 전 새 작업 금지) `[설계 필요]` | MySQL `absa`, S3 원본 리뷰 |

- 외부 사용자 요청은 CloudFront → NLB → Istio Ingress를 거쳐 SSR 웹 또는 해당 업무 API의 사용자용 경로로 간다. 내부 API, 워커, Qdrant, 모델 서버는 내부 경로에서 접근한다. 외부 TLS 종료, 인증·세션 방식과 서비스별 L7 정책은 `[설계 필요]`다.
- 업무 서비스는 하나의 RDS MySQL 인스턴스를 쓰되 자기 스키마와 별도 계정으로만 접근한다. 서비스 간 직접 조회·JOIN·외래 키 참조를 금지한다. 업무 동기 호출은 REST/OpenAPI, 비동기 이벤트는 SNS·소비자별 SQS를 사용하며 생산 서비스가 Outbox를 소유한다.
- 미니 LMS와 Papers의 유일한 연결점은 LMS가 학습 로그·학습자 사본을 보내는 수집 API다. Papers는 LMS DB를 직접 조회하지 않고, 학습자 이름·부모 이메일·동의 여부의 사본만 읽는다. 호출은 서비스 토큰으로 인증하고 `log_id`가 같으면 무시해 중복 저장을 막는다(멱등) `[확정]`. 외부 AI 모델은 Papers 서버에서만 호출하고 키를 브라우저에 두지 않는다 `[확정]`.
- Identity는 사용자·팀·역할 사실을 제공하고 Document는 문서 권한을 최종 판단한다. RAG는 검색 후보의 문서 ID·버전을 Document 내부 API에서 재검증한 뒤 허용된 본문·출처만 결과나 모델 입력에 사용한다. 권한 확인이 실패하면 내용을 반환하지 않는다.
- Document는 확정 버전의 S3 스냅샷을 준비한 뒤 인덱싱 이벤트를 발행한다. RAG 인덱서는 이벤트를 받아 S3 입력을 읽고 OpenAI Embeddings와 Qdrant로 인덱싱한다. ABSA는 주간 집계를 전달할 때 Document API 또는 합의된 이벤트 계약을 사용한다.
- 교차 트랙 연동의 공통 입출력 예시는 풀스택이 작성하고 참여 트랙이 검증한다. 공개·내부 OpenAPI와 이벤트 계약은 [contracts](../contracts/README.md)에 둔다. 실제 URL·필드·오류 및 이벤트 스키마는 `[설계 필요]`다.

## 기술 스택

| 영역 | 경로 | 스택 | 상태 |
|---|---|---|---|
| SSR 웹 | `apps/web` | Next.js, vanilla-extract, TanStack Query, React 기본 상태 | `[확정]` |
| 블록 에디터 | `apps/web` | BlockNote 코어, XL 패키지 금지 | `[확정]` |
| Identity·Document API | `apps/identity`, `apps/document` | NestJS (기존 TS 백엔드 기준) | `[확정]` |
| TS 공통 | `apps/*`, `packages/*` 내 TS 프로젝트 | pnpm, TypeScript ~6.0.3, Vitest, Prettier (`singleQuote`, `trailingComma: all`) | `[확정]` |
| TS 린트 | `apps/web` 및 TS 백엔드·공유 패키지 | 웹은 ESLint (`eslint-config-next`), 나머지는 oxlint (`--deny-warnings`) | `[확정]` |
| TS 공유 스키마 | `packages/schemas` | zod, tsup, 워크스페이스 의존성 | `[확정]` |
| 데이터·이벤트 | 각 서비스, `infra/` | RDS MySQL, S3, Qdrant, SNS·SQS·Outbox | `[확정]` |
| RAG 임베딩·생성 | `apps/rag`, `infra/` | OpenAI Embeddings, KServe Standard·vLLM | `[확정]` |
| 인프라·배포 | `infra/`, `.github/` | AWS·EKS, Terraform, Karpenter, Istio Ambient, GitHub Actions·ECR·Argo CD | `[확정]` |
| 모델 학습·서빙 | `apps/absa`, `infra/` | 독립형 Kubeflow Pipelines, KServe Standard, S3 모델 아티팩트 | `[확정]` |
| 관측 | `infra/`, 각 서비스 | OpenTelemetry, Prometheus, Grafana, Alloy, Loki, Tempo | `[확정]` |
| 미니 LMS | `apps/lms` | 프레임워크·저장소는 기획서가 정하지 않음. 리포지토리 기존 TS 스택(pnpm, Next.js 또는 NestJS)을 따르되 새 기술 도입은 ADR + 팀장 승인 | `[설계 필요]` |
| 학부모 메일 전송 | Document 또는 Identity | 개발은 콘솔·로컬 메일함 mock, 실제 SMTP는 환경변수. 기존 Gmail Nodemailer 어댑터 재사용 여부 | `[설계 필요]` |
| AI LAB 모델 연동 | Papers 서버 | `analyze(modelId, csvText) => { score, detail? }` 어댑터 인터페이스, 초기 mock(카드당 3~6초 지연, 입력으로 결정되는 점수). 실제 모델·점수 기준은 미정 | `[설계 필요]` |
| RAG·ABSA 구현 | `apps/rag`, `apps/absa` | 서비스 프레임워크, Python 도구, 임베딩 모델·차원, ABSA 모델·서빙 런타임 | `[설계 필요]` |
| 문서 저장·DB | `apps/document`, 각 서비스 | 편집 원본 형식·저장 위치, ORM, SQL 적용 방식 | `[설계 필요]` |

v7 전환에 따라 이전 회사·스페이스·대표·관리자 다중 역할 모델(`policy_version=2`, 정책 v1.3)은 새 부서·3역할 모델로 대체할 예정이다. DB 스키마와 공개 API 계약이 바뀌므로 구현 전에 ADR과 팀장 승인이 필요하다 `[설계 필요]` — 상세는 [v7 전환 현황](product/v7-transition.md).

[기존 메모리 저장소 ADR](../tracks/fullstack/docs/adr/ADR-12-in-memory-storage.md)은 초기 프로토타입 기록이다. 서비스 대상 저장소는 위 표를 따르고, [BlockNote ADR](../tracks/fullstack/docs/adr/ADR-12-block-editor.md)의 편집 원본 저장 모델은 새 계약에서 재검토한다. PII 마스킹, 이중 리스크 스코어링, LLM-judge·메타평가의 유지 범위·소유권 및 문서·목차 요약 담당은 `[설계 필요]`로 둔다.

## 검사 명령

실행 프로젝트는 `format` / `lint` / `typecheck` / `test` / `build` 검사 인터페이스를 제공한다. README만 있는 서비스의 검사는 미정의로 보고한다. 실행과 리뷰 기준은 [워크플로우 §6·§11](../tracks/fullstack/docs/workflow.md)을 따른다.
