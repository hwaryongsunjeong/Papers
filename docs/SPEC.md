# SPEC — 서비스 경계와 기술 스택

## 불변 규칙

> 이 문서의 확정 스택에서 벗어나려면 ADR을 먼저 작성하고 팀장 승인을 받는다. 설계 필요 항목은 담당자와 합의한 뒤 구현한다.

## 서비스와 데이터 소유권

SSR 웹은 별도 배포한다. 업무 서비스는 네 개이며 API·워커·모델 서버는 각각 필요한 단위로 배포한다.

| 서비스 | 코드 경로 | 책임 | 소유 데이터 |
|---|---|---|---|
| Identity | `apps/identity` | 계정, 인증, 워크스페이스, 팀·역할·멤버십 | MySQL `identity` |
| Document | `apps/document` | 템플릿, 문서, 칸반, 검토·승인, ACL, 감사 이력, 자동 작성과 알림 | MySQL `document`, S3 확정 문서 스냅샷 |
| RAG | `apps/rag` | 검색·답변 API, 검색·권한 로직, 인덱싱 워커 | MySQL `rag`, Qdrant 검색용 인덱스 |
| ABSA | `apps/absa` | Steam 리뷰 수집, 분석·집계, 대시보드 API와 주간 보고서 요청 | MySQL `absa`, S3 원본 리뷰 |

- 외부 사용자 요청은 CloudFront → NLB → Istio Ingress를 거쳐 SSR 웹 또는 해당 업무 API의 사용자용 경로로 간다. 내부 API, 워커, Qdrant, 모델 서버는 내부 경로에서 접근한다. 외부 TLS 종료, 인증·세션 방식과 서비스별 L7 정책은 `[설계 필요]`다.
- 업무 서비스는 하나의 RDS MySQL 인스턴스를 쓰되 자기 스키마와 별도 계정으로만 접근한다. 서비스 간 직접 조회·JOIN·외래 키 참조를 금지한다. 업무 동기 호출은 REST/OpenAPI, 비동기 이벤트는 SNS·소비자별 SQS를 사용하며 생산 서비스가 Outbox를 소유한다.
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
| RAG·ABSA 구현 | `apps/rag`, `apps/absa` | 서비스 프레임워크, Python 도구, 임베딩 모델·차원, ABSA 모델·서빙 런타임 | `[설계 필요]` |
| 문서 저장·DB | `apps/document`, 각 서비스 | 편집 원본 형식·저장 위치, ORM, SQL 적용 방식 | `[설계 필요]` |

[기존 메모리 저장소 ADR](../tracks/fullstack/docs/adr/ADR-12-in-memory-storage.md)은 초기 프로토타입 기록이다. 서비스 대상 저장소는 위 표를 따르고, [BlockNote ADR](../tracks/fullstack/docs/adr/ADR-12-block-editor.md)의 편집 원본 저장 모델은 새 계약에서 재검토한다. PII 마스킹, 이중 리스크 스코어링, LLM-judge·메타평가의 유지 범위·소유권 및 문서·목차 요약 담당은 `[설계 필요]`로 둔다.

## 검사 명령

실행 프로젝트는 `format` / `lint` / `typecheck` / `test` / `build` 검사 인터페이스를 제공한다. README만 있는 서비스의 검사는 미정의로 보고한다. 실행과 리뷰 기준은 [워크플로우 §6·§11](../tracks/fullstack/docs/workflow.md)을 따른다.
