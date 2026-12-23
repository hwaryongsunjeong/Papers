<div align="center">
  <img src="apps/papers_web/public/images/omok-profile.webp" width="104" alt="Papers의 사내 문서 검색 도우미 오목이" />
  <h1>Papers</h1>
  <p><strong>교육 현장의 기록을 검토 가능한 보고서로, 확정된 보고서를 필요한 사람에게.</strong></p>
  <p>
    <a href="docs/product/Papers_기획서_v8.md">제품 기획</a> ·
    <a href="docs/SPEC.md">서비스 설계</a> ·
    <a href="contracts/openapi/README.md">API 명세</a> ·
    <a href="tracks/infra/docs/architecture-v8.md">인프라 구조</a> ·
    <a href="tracks/security/docs/test-records/README.md">보안 검증</a>
  </p>
  <p>
    <a href="https://paperbird.cloud/">Papers</a> ·
    <a href="https://lms.paperbird.cloud/">LMS</a> ·
    <a href="https://paperbird.cloud/deliverables">프로젝트 산출물</a> ·
    <a href="https://paperbird.cloud/storybook/">디자인 시스템</a>
  </p>
  <p>
    <a href="https://paperbird.cloud/deliverables#requirements">풀스택 산출물</a> ·
    <a href="https://paperbird.cloud/deliverables#threats">보안 산출물</a> ·
    <a href="https://paperbird.cloud/deliverables#infra-code">인프라 산출물</a> ·
    <a href="https://paperbird.cloud/deliverables#source-overview">공통 계약 명세</a>
  </p>
</div>

![Papers 문서 보드에서 부서의 작성·검토·확정 진행 상황을 보는 화면](apps/papers_web/public/images/product/board.jpg)

[저장소 정보](#저장소-정보) · [서비스 소개](#서비스-소개) · [기술과 구조](#기술-스택과-디렉터리-구조) · [로컬 실행](#로컬-실행) · [사용 방법](#역할별-시연) · [테스트](#상태-확인과-테스트) · [합반 연계](#합반-연계-정보)

## 저장소 정보

| 항목 | 내용 |
| --- | --- |
| 프로젝트 | **Papers** · 지능형 문서 요약 및 딜리버리 앱 |
| 팀 | [hwaryongsunjeong](https://github.com/hwaryongsunjeong) · 풀스택, AI, 인프라, 보안 합반 프로젝트 |
| 저장소 | [github.com/hwaryongsunjeong/Papers](https://github.com/hwaryongsunjeong/Papers) |
| 기준 브랜치 | `main` · [브랜치와 PR 운영 방식](docs/conventions/PR_STRATEGY.md) |

### 함께 만든 사람들

| 기여자 | 주요 기여 |
| --- | --- |
| [@maru-dev4905](https://github.com/maru-dev4905) | 직원 인증, 문서·학습 서비스, 보고서 자동화와 웹 연동 |
| [@tosolvetheproblem](https://github.com/tosolvetheproblem) | 학습 로그 대시보드, 보고서 미리보기와 웹 화면 |
| [@AnbyMata](https://github.com/AnbyMata) | 오목이 검색·접근 통제, AI LAB 모델 평가와 결과 시각화 |
| [@revist-8956](https://github.com/revist-8956) | AWS 인프라, 배포 자동화, 모델 서빙과 모니터링 |

[전체 기여 기록](https://github.com/hwaryongsunjeong/Papers/graphs/contributors)

## 서비스 소개

교육 회사의 서비스팀은 매번 학습 기록을 모아 보고서를 쓰고, 검토가 끝난 파일을 보호자에게 전달해야 합니다. Papers에서는 직원이 업무 자료를 올려 AI 초안을 다듬거나, LMS의 진도·평가·수강평을 바탕으로 학생별 또는 강좌별 보고서를 만들 수 있습니다. 팀장이 확정한 학부모 보고서는 수신에 동의한 보호자에게 PDF로 보내고 전달 결과까지 확인합니다.

| 업무 자료로 작성하는 문서 | 학습 기록으로 생성하는 보고서 |
| :---: | :---: |
| ![문서 본문과 검토 의견을 함께 보는 화면](apps/papers_web/public/images/product/review.jpg) | ![학습 추세와 항목별 결과를 담은 보고서 화면](apps/papers_web/public/images/product/report.jpg) |
| 원문과 AI 요약을 대조하고 직접 수정합니다. | 집계 기준을 유지하기 위해 원천 데이터를 보완한 뒤 다시 생성합니다. |

- **오목이**는 질문한 직원이 열람할 수 있는 사내 문서에서 답변 근거를 찾습니다.
- **미니 LMS**는 가상 학습자의 수강·퀴즈·후기 기록을 만듭니다. 수강평 분석은 설명, 난이도, 강사 전달력 등 항목별로 의견을 분류합니다.
- **AI LAB**은 동일한 평가 자료로 후보 모델을 비교합니다. 평가 결과를 Document에 보내면 다른 보고서와 같은 검토 절차를 거칩니다.

## 기술 스택과 디렉터리 구조

| 영역 | 기술과 용도 |
| --- | --- |
| 웹 | Next.js · React · TypeScript · Tailwind CSS · BlockNote · Recharts |
| API와 계약 | NestJS · Zod · OpenAPI 3.1 · Python 기반 AI 서비스 |
| 데이터와 이벤트 | MySQL 8 · 트랜잭셔널 아웃박스 · Amazon SNS / SQS · S3 · SES |
| AI와 검색 | Qwen3-14B · vLLM · LLM Gateway · Qdrant |
| 배포와 관측 | Terraform · Amazon EKS · GitHub Actions · Argo CD · OpenTelemetry · Prometheus |

```text
Papers/
├── apps/
│   ├── papers_web/             직원용 사내 웹
│   ├── identity/               직원 계정, 인증과 세션
│   ├── document/               문서, 보고서, 검토, 내보내기와 메일
│   ├── lms_web/               학습자용 데모 웹
│   ├── lms_api/               강좌, 학습 기록과 수강평 분석
│   ├── omoki/                  문서 검색, 색인과 질의응답
│   └── ailab/                  모델 비교 실험과 평가 결과
├── packages/                   공용 Zod 스키마와 서버 모듈
├── contracts/                  API·이벤트 계약과 OpenAPI
├── infra/                      Terraform, Argo CD, 운영 설정
├── tracks/                     풀스택·AI·인프라·보안 설계와 검증 기록
├── docs/                       제품 기획, 서비스 경계와 DB 설계
└── .env.example                로컬 환경 변수 예시
```

[전체 디렉터리 안내](setting.md) · [데이터 모델](docs/product/db-schema-v8.md) · [API와 이벤트 계약](contracts/README.md)

## 로컬 실행

> [!TIP]
> **처음 실행한다면** 일반 문서 한 건을 업로드하고 팀장 계정으로 검토해 보세요. 이 과정은 GPU나 AWS 계정 없이 가능합니다. 아래 명령은 웹 2개와 API 3개를 실행합니다.

### 1. 준비

Node.js 22.18 이상, pnpm 10.33.2, MySQL 8을 준비합니다. 로컬 MySQL에 빈 스키마 `identity`, `document`, `lms`를 만들고 각 계정에 자기 스키마의 읽기·쓰기와 초기 마이그레이션에 필요한 DDL 권한을 부여합니다. 이후 명령은 저장소 루트에서 실행합니다.

### 2. 설치와 환경 변수

~~~sh
pnpm install --frozen-lockfile
cp -n .env.example .env
chmod 600 .env
~~~

[환경 변수 예시](.env.example)를 복사한 뒤 아래 값을 확인합니다. 비밀번호와 키는 로컬에서 별도로 생성합니다.

| 변수 | 용도 | 로컬 예시 또는 설정 기준 |
| --- | --- | --- |
| `IDENTITY_DB_PASSWORD`, `DOCUMENT_DB_PASSWORD`, `LMS_DB_PASSWORD` | 분리된 DB 계정의 비밀번호 | 각 계정과 일치하는 값 |
| `IDENTITY_ADMIN_LOGIN_ID` | 최초 관리자 로그인 | `admin@example.invalid` |
| `IDENTITY_ADMIN_PASSWORD` | 최초 관리자 임시 비밀번호 | 영문·숫자·특수문자를 포함한 8~128자 |
| `IDENTITY_IDEMPOTENCY_HMAC_KEY` | 중복 요청 검증 | 무작위 문자열 32자 이상 |
| `NEXT_PUBLIC_IDENTITY_API_URL` | 브라우저 인증 요청 | `http://localhost:4010` |
| `NEXT_PUBLIC_DOCUMENT_API_URL` | 브라우저 문서 요청 | `http://localhost:4020` |
| `LMS_API_URL` | 미니 LMS의 서버 요청 | `http://127.0.0.1:4030` |
| `DOCUMENT_REPORT_GENERATOR_URL`, `DOCUMENT_REPORT_GENERATOR_TOKEN` | 선택 사항인 사내 AI 게이트웨이 연결 | 미연결 시 비워 둠 |
| `DOCUMENT_REPORT_GENERATOR_MODEL` | 게이트웨이 모델 별칭 | `document-report` |

직접 작성한 셸 호환 `.env`만 불러옵니다. 특수문자를 포함한 값은 작은따옴표로 감싸고, 비밀값은 Git이나 브라우저에 노출되는 `NEXT_PUBLIC_*` 변수에 넣지 않습니다. 운영에서는 서비스별로 환경 변수를 분리하고 초기 설정 후 관리자 시드 비밀번호를 제거합니다.

### 3. 빌드와 DB 초기화

~~~sh
set -a
. ./.env
set +a
pnpm --filter @papers/schemas build
pnpm --filter @papers/server build
pnpm --filter @papers/identity --filter @papers/document --filter @papers/lms-api run build
pnpm --filter @papers/identity migrate:v2
pnpm --filter @papers/document migrate:v2
pnpm --filter @papers/lms-api migrate
# 최초 한 번만 실행
pnpm --filter @papers/identity seed:v2
pnpm --filter @papers/lms-api seed
~~~

### 4. API 및 웹 시작

첫 번째 터미널에서 API 세 개를 실행합니다. Identity와 Document는 v2 마이그레이션만 사용합니다.

~~~sh
pnpm --parallel --filter @papers/identity --filter @papers/document --filter @papers/lms-api run start
~~~

두 번째 터미널에서 웹을 실행합니다. 쿠키가 필요한 브라우저 요청은 웹과 API 모두 `localhost`로 통일합니다.

~~~sh
set -a
. ./.env
set +a
pnpm --parallel --filter @papers/web --filter @papers/lms-web run dev
~~~

| 서비스 | 로컬 주소 | 실행 및 API |
| --- | --- | --- |
| Papers 웹 | http://localhost:3000 | [사용 방법](apps/papers_web/README.md) |
| Identity | http://localhost:4010 | [인증과 계정](apps/identity/README.md) · [OpenAPI](contracts/openapi/identity.v2.json) |
| Document | http://localhost:4020 | [문서와 보고서](apps/document/README.md) · [OpenAPI](contracts/openapi/document.v2.json) |
| 미니 LMS 웹 | http://localhost:3001 | [학습자 데모](apps/lms_web/README.md) |
| LMS API | http://localhost:4030 | [가상 데이터](apps/lms_api/README.md) · [OpenAPI](contracts/openapi/lms.v1.json) |

각 서비스의 상태는 `/health`에서 확인할 수 있습니다.

## 역할별 시연

**먼저 계정을 준비합니다.** Identity 시드가 만드는 계정은 관리자 한 명입니다. `admin@example.invalid`로 로그인해 비밀번호를 바꾸고 직원 관리에서 아래 예시 계정을 발급합니다. 각 사용자도 첫 로그인 때 임시 비밀번호를 변경합니다.

| 역할 | 예시 계정 | 확인할 동작 |
| --- | --- | --- |
| 서비스팀 직원 | `writer@example.invalid` | 자료 업로드, 본문 편집, 검토 요청 |
| 서비스팀 팀장 | `lead@example.invalid` | 같은 부서의 문서 확정 또는 사유를 남겨 반려 |
| LAB팀 직원·팀장 | `lab@example.invalid`, `lab-lead@example.invalid` | 서비스팀 문서 접근 제한 확인 |

**문서 검토를 시연합니다.** 직원과 팀장이 서로 다른 브라우저 프로필을 사용하면 세션을 유지한 채 역할을 바꿔 볼 수 있습니다.

| 순서 | 화면 | 사용 방법 |
| --- | --- | --- |
| 1 | 부서 문서 → 업로드 | [주간 업무 예시](apps/document/examples/weekly.md)를 선택하고 제목과 미리보기를 확인합니다. UTF-8 TXT·MD·Markdown 파일 한 개를 256 KiB, 2,000줄 이내로 업로드할 수 있습니다. 원본 바이너리는 보관하지 않습니다. |
| 2 | 원문 저장 또는 AI 보고서 생성 | 모델이 없으면 원문을 저장합니다. 사내 Qwen이 연결돼 있으면 6,000 UTF-16 코드 단위 이내의 자료로 요약을 요청하고 인용을 원문과 대조해 수정합니다. |
| 3 | 문서 상세 → 검토 요청 | 직원이 일반 문서를 편집한 뒤 검토를 요청합니다. 팀장은 보드의 검토 열이나 목록 필터에서 해당 문서를 찾습니다. |
| 4 | 검토 → 반려 또는 확정 | 팀장이 사유를 남겨 반려하면 작성자가 수정 후 다시 요청합니다. 확정된 문서는 대표도 조회할 수 있습니다. |

**학습 보고서 발송은 별도 연동이 필요합니다.** LMS 시드는 학습자 데모용 데이터를 만듭니다. Document 대시보드에는 [이벤트 수신과 집계](apps/document/README.md)를 연결해야 합니다.

1. 학생·강좌 로그에서 대상과 기간을 정하고 미리보기 후 [자동 보고서](apps/document/LEARNING_REPORTS.md)를 요청합니다. 비동기 생성이 끝나면 검토 상태로 등록됩니다.
2. 정형 보고서는 모든 상태에서 본문이 잠깁니다. 반려되면 원천 데이터를 보완해 새 보고서를 생성합니다. 기존 확정본은 유지됩니다.
3. **확정된 학부모 보고서**에서 담당자가 수신자와 동의를 확인하고 [메일 발송과 이력](apps/document/PARENT_MAIL_API.md)을 조회합니다. 서버는 확정 여부를 검증하고 발송 직전에 LMS 수신 동의를 다시 확인합니다.

> [!IMPORTANT]
> 기본 실행에는 모델 서빙, 수강평 분석, AI LAB, 메시징 워커, S3, SES가 포함되지 않습니다. 내보내기와 메일 접수·발송은 기본적으로 꺼져 있습니다. 실제 메일 검증은 SES 샌드박스에서 인증한 팀 수신함으로만 진행합니다.

## 상태 확인과 테스트

### 실행 확인

~~~sh
for port in 3000 3001 4010 4020 4030; do
  curl -fsS "http://localhost:$port/health"
  echo
done
~~~

정상인 서비스는 HTTP 200을 반환합니다. 다음은 웹 응답 예시입니다.

~~~json
{"status":"ok","timestamp":"2026-12-22T06:00:00.000Z"}
~~~

웹의 `/health`는 프로세스 응답을, 각 공개 API는 자기 DB의 `SELECT 1`까지 확인합니다. DB에 연결할 수 없으면 HTTP 503을 반환합니다. 모델·큐·메일 전달 상태는 각각의 워커와 운영 지표에서 확인합니다.

### 단위 테스트

로컬 실행의 빌드 단계를 마친 뒤 저장소 루트에서 실행합니다.

~~~sh
pnpm --filter @papers/identity --filter @papers/document --filter @papers/lms-api run test
pnpm --filter @papers/web --filter @papers/lms-web run test
~~~

### 문서 API 통합 테스트

Docker를 실행하고 Identity·Document 빌드를 마친 뒤 아래 명령을 실행합니다. [검사 스크립트](apps/document/scripts/check-v2-documents.mjs)가 임시 MySQL과 로컬 서비스를 시작해 문서 생성, 권한 거부, 검토·확정 상태 전환 등을 검사합니다.

~~~sh
pnpm --filter @papers/document run test:v2
~~~

| 검증 관점 | 기대 결과 |
| --- | --- |
| 정상 흐름 | 직원이 업로드한 문서를 같은 부서 팀장이 검토하고 확정할 수 있습니다. |
| 접근 통제 | 다른 부서 직원은 본문을 읽을 수 없고 대표는 확정 전 문서를 볼 수 없습니다. |
| 승인 상태 | 미확정 보고서는 메일 요청이 거부됩니다. 발송 직전에 수신 동의가 철회된 경우에도 보내지 않습니다. |

## 합반 연계 정보

| 영역 | 연동 지점 | 설계 및 검증 |
| --- | --- | --- |
| 풀스택 | 직원 인증, 문서 상태 전환, LMS 이벤트와 보고서 전달 | [OpenAPI 3.1과 로컬 Swagger UI](contracts/openapi/README.md) · [공유 스키마](packages/schemas) |
| AI | 모델 비교, 수강평 분석과 보고서 생성 | [AI LAB](apps/ailab/) · [평가 기록](tracks/ai/docs/STATUS.md) |
| 인프라 | 클러스터, 배포, 모델 서빙, 큐와 관측 | [운영 구조](infra/README.md) · [시스템 아키텍처](tracks/infra/docs/architecture-v8.md) |
| 보안 | 문서 열람 권한, 검색 근거 제한과 가드레일 | [오목이](apps/omoki/README.md) · [보안 테스트 기록](tracks/security/docs/test-records/) |

**포트와 인증** · 웹은 3000·3001, 공개 API는 4010·4020·4030입니다. 내부 API는 Identity 4011, Document 4021, LMS 4031로 분리합니다. Document 내부 포트의 `/health`에도 Indexer 인증이 필요합니다.

**테스트 데이터** · [시연 계정 발급](#역할별-시연) · [가상 학습 데이터](apps/lms_api/README.md) · [업로드 샘플](apps/document/examples/weekly.md) · [학부모 메일 검증 기록](tracks/fullstack/docs/operations/2026-12-21-parent-report-redesign-production.md)

<details>
<summary>OpenTelemetry 추적 설정과 민감정보 처리</summary>

`OTEL_SDK_DISABLED=false`와 `OTEL_EXPORTER_OTLP_ENDPOINT`를 함께 설정하면 OTLP HTTP 전송이 활성화됩니다. 수집기 기본 URL에는 `/v1/traces`를 붙이지 않습니다.

`OTEL_SERVICE_NAME` 기본값은 프로세스별로 `identity`, `document`, `lms-api`, `papers-web`, `lms-web`입니다. 접근 로그와 트레이스는 `trace_id`로 연결합니다. 공용 HTTP 추적에서 `/health`를 제외하고 파일 본문, 반려 사유, 토큰과 비밀번호는 추적 속성에 넣지 않습니다.

</details>
