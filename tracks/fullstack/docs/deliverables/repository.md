# 서비스 코드 저장소

실행 순서와 역할별 시연 절차를 정리했다. 명령은 저장소 루트에서 실행한다. 모델과 메일을 연결하지 않아도 원문 저장과 문서 검토를 시연할 수 있다.

## 1. 저장소 정보

| 항목 | 내용 |
|---|---|
| 프로젝트 | Papers · 지능형 문서 요약 및 전달 서비스 |
| 팀 | Papers 풀스택팀 |
| 저장소 URL | [github.com/hwaryongsunjeong/Papers](https://github.com/hwaryongsunjeong/Papers) |
| 주요 브랜치 | main · 산출물의 코드 기준 7e0ebadf |
| 담당 | 풀스택은 직원 인증·문서·LMS·웹, AI는 모델과 평가, 인프라는 배포·관측, 보안은 접근 통제와 재검증 담당 |
| 참여자 | [저장소 기여자 목록](https://github.com/hwaryongsunjeong/Papers/graphs/contributors) · 개인별 배정은 팀 명단 기준 |

## 2. 서비스 소개

교육 회사 직원은 업무 자료를 업로드해 AI 초안을 수정하거나 학습 기록으로 정형 보고서를 만든다. 부서 팀장이 내용을 검토하고, 서비스팀은 확정된 학부모 보고서를 동의한 보호자에게 PDF로 전달한다.

## 3. 기술 스택 및 디렉터리 구조

| 영역 | 기술 |
|---|---|
| 백엔드 | NestJS, TypeScript, Zod, REST, OpenAPI 3.1 |
| 프론트엔드 | Next.js, React, Tailwind CSS, Radix UI, Recharts |
| 데이터 | MySQL 8 서비스별 스키마, Outbox, SNS·SQS |
| AI | 사내 Qwen3-14B, vLLM, LLM Gateway |
| 운영 | EKS, S3, SES, OpenTelemetry |

~~~text
Papers/
├── apps/
│   ├── identity/       직원 계정·세션
│   ├── document/       문서·보고서·메일 및 워커
│   ├── lms_api/        학습 기록·수강평
│   ├── papers_web/     사내 웹
│   ├── deliverables/   프로젝트 산출물
│   ├── storybook/      디자인 시스템
│   ├── lms_web/        미니 LMS
│   ├── ailab/          평가
│   └── omoki/          사내 검색과 질의
├── packages/           공유 스키마와 서버 도구
├── contracts/          API·이벤트 계약과 OpenAPI
├── infra/              인프라·배포 설정
├── tracks/             트랙별 설계와 운영 검증
└── .env.example        환경 변수 예시
~~~

## 4. 실행 방법

### ① 사전 준비

Node.js 22.18 이상, pnpm 10.33.2, MySQL 8을 준비한다. 로컬에 identity, document, lms 빈 스키마와 해당 스키마에만 DDL 권한이 있는 계정을 각각 만든다.

### ② 환경 변수

| 변수명 | 설명 | 예시 |
|---|---|---|
| NEXT_PUBLIC_IDENTITY_API_URL | 브라우저의 직원 인증 주소 | http://localhost:4010 |
| NEXT_PUBLIC_DOCUMENT_API_URL | 문서 API | http://localhost:4020 |
| LMS_API_URL | LMS 서버 | http://127.0.0.1:4030 |
| DOCUMENT_REPORT_GENERATOR_URL | 사내 모델 엔드포인트 | 승인된 내부 주소 사용 |
| DOCUMENT_REPORT_GENERATOR_MODEL | 게이트웨이 모델 별칭 | document-report |
| DOCUMENT_REPORT_GENERATOR_TOKEN | 모델 호출 인증 | 비밀 저장소에서 주입 |
| DOCUMENT_PARENT_MAIL_REQUESTS_ENABLED | 발송 접수 | false |
| DOCUMENT_PARENT_MAIL_WORKER_ENABLED | 발송 처리 | false |

[전체 .env.example](#environment)에서 서비스별 DB와 추적 설정을 확인한다. 저장소에는 실제 비밀번호나 모델 토큰을 넣지 않는다.

### ③ 설치 및 실행

{{setup}}

### ④ 실행 확인

~~~sh
for port in 3000 3001 4010 4020 4030; do
  curl -fsS "http://localhost:$port/health"
done
~~~

정상 예시 · HTTP 200

~~~json
{"status":"ok","timestamp":"2026-12-22T06:00:00.000Z"}
~~~

공개 API는 자신의 DB 연결까지 확인한다. 웹은 프로세스 상태를 보여준다. 이 응답만으로 모델이나 메일 워커 상태를 판정할 수 없다.

## 5. 서비스 사용 방법

| 기능 | 사용 방법 | 화면 |
|---|---|---|
| 업로드 | UTF-8 TXT·MD·Markdown 한 개를 선택한다. 256 KiB, 2,000줄 이내 | 부서 문서 → 업로드 |
| AI 초안 | 6,000 UTF-16 코드 단위 이내로 요약을 요청하고 인용과 원문을 대조해 저장 | 업로드 → AI 보고서 |
| 정형 보고서 | 대상과 기간 선택 후 미리보기에서 생성 요청 | 학생·강좌 로그 → 보고서 생성 |
| 검토 | 일반 문서는 작성·반려 중 편집, 정형은 원천 데이터 보완 후 재생성 | 칸반 또는 목록 → 검토 → 확정·반려 |
| 전달 | 확정된 학부모 보고서에서 수신 정보와 동의를 확인하고 요청별 처리 결과 조회 | 문서 상세 → 학부모 메일 → 이력 |

### 시연 화면

이전 검증에 사용한 가상 데이터 화면이다. 그림을 선택하면 확대할 수 있다.

![부서 문서 목록의 업로드 버튼과 상태 필터](screens/documents.png)

![AI 초안 수정과 원문 인용 대조](screens/upload.png)

![학습 로그 통합 보고서 생성 미리보기](screens/summary.png)

![학부모 메일 예약과 발송 요청 이력](screens/mail.png)

### 역할별 계정과 가상 데이터

{{demo}}

### UI 컴포넌트 확인

상단 **디자인 시스템 ↗**에서 [Storybook](https://storybook.paperbird.cloud/)을 연다. 디자인 시스템은 로그인 없이 이용할 수 있다. 개발 환경에서는 아래 명령으로 [로컬 Storybook](http://127.0.0.1:6006)을 시작한다. 한눈에 보기에서 업무별 컴포넌트를 검색하거나 공용 UI 21종을 비교한다. 왼쪽의 입력·표시·탐색·오버레이에서 개별 예제를 선택한다.

~~~sh
pnpm --filter @papers/storybook run dev
# 정적 배포 파일을 만들 때
pnpm --filter @papers/storybook run build
~~~

## 6. 테스트 실행 방법

먼저 위 설치·빌드 단계를 완료한다. Document 통합 검사에는 로컬 Docker가 필요하다. 실행기가 일회용 MySQL 컨테이너를 기동하고 검사 후 종료한다.

~~~sh
pnpm --filter @papers/identity --filter @papers/document --filter @papers/lms-api --filter @papers/web run test
# 격리된 개발 환경에서만 실행
pnpm --filter @papers/document run test:v2
~~~

| 시나리오 | 기대 결과 |
|---|---|
| 정상 생성과 같은 부서 팀장의 승인 | 작업 완료 후 review, 승인 후 confirmed |
| 직원의 승인 요청 또는 타 부서 접근 | 권한 거절 또는 리소스 비공개 |
| 미확정 보고서의 메일 요청 | 422 PARENT_REPORT_REQUIRED · 발송 작업 미생성 |
| 이전 문서 버전 또는 수신자 정보 변경 | 충돌 안내 후 새 상태 조회 |
| AI 지연 | 시간 초과 안내, 원문 저장 경로 유지 |

## 7. 합반 연계 정보

| 항목 | 내용 |
|---|---|
| 명세 | [API 명세서](#api) · [Swagger 실행 안내](#swagger) · [이벤트](#events-current) |
| 포트 | Papers 3000, LMS 웹 3001, Identity 4010/4011, Document 4020/4021, LMS 4030/4031 |
| 상태 확인 | 공개 GET /health, 내부 포트에는 서비스별 인증 적용 |
| 가상 자료 | apps/document/examples/weekly.md · LMS seed · 관리자 발급 계정 |
| 추적 | OTEL_SDK_DISABLED와 OTEL_EXPORTER_OTLP_ENDPOINT를 설정하고 trace_id로 연계한다. |
