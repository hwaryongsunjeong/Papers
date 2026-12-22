# Papers 풀스택 서비스

[GitHub 저장소](https://github.com/hwaryongsunjeong/Papers) · [제품 기획](docs/product/Papers_기획서_v8.md) · [서비스 경계](docs/SPEC.md) · [API와 Swagger UI](contracts/openapi/README.md) · [환경 변수](.env.example)

Papers는 교육 회사의 부서 문서와 학습 보고서를 관리한다. 직원은 문서를 작성하거나 학습 데이터를 바탕으로 보고서를 생성한다. 같은 부서 팀장이 내용을 검토해 확정하거나 사유를 남겨 반려한다. 대표는 확정된 문서만 조회한다.

## 로컬 실행

Node.js 22.18 이상, pnpm 10.33.2, MySQL 8을 사용한다. 저장소 루트에서 실행한다. 운영 DB와 분리된 빈 스키마 identity, document, lms와 각각 자기 스키마에만 권한이 있는 계정을 준비한다. 초기 마이그레이션에는 DDL 권한도 필요하다.

~~~sh
pnpm install --frozen-lockfile
cp -n .env.example .env
chmod 600 .env
~~~

.env에 DB 비밀번호 세 개, 최초 관리자 비밀번호(영문·숫자·특수문자 포함 8~128자), 32자 이상의 임의 IDENTITY_IDEMPOTENCY_HMAC_KEY를 설정한다. 아래 명령은 직접 작성한 셸 호환 .env를 사용한다. 특수문자가 있는 값은 작은따옴표로 감싼다. 실데이터와 비밀값은 커밋하지 않는다.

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

같은 셸에서 아래 명령을 실행한다. 터미널을 나눈 경우 각 셸에서 환경 변수를 다시 읽는다. Identity와 Document의 v1 마이그레이션은 섞지 않는다.

~~~sh
pnpm --parallel --filter @papers/identity --filter @papers/document --filter @papers/lms-api run start
# 다른 터미널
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

웹과 API는 브라우저에서 동일한 호스트 이름을 사용한다. NEXT_PUBLIC 변수는 웹 빌드 전에 설정하며 비밀값을 넣지 않는다. 운영에서는 서비스별로 환경 변수를 분리하고 관리자 시드 비밀번호는 최초 실행 후 제거한다.

## 역할별 시연

1. admin@example.invalid로 최초 로그인해 비밀번호를 변경한다. 관리자 직원 관리에서 서비스팀 직원 writer@example.invalid, 서비스팀 팀장 lead@example.invalid, LAB팀 직원 lab@example.invalid와 팀장 lab-lead@example.invalid를 생성한다. 이 주소는 예시이며 시드가 자동 생성하는 계정은 관리자 한 명이다. 각 임시 비밀번호는 최초 로그인 시 변경한다.
2. 직원으로 부서 문서에서 업로드를 선택한다. [예시 파일](apps/document/examples/weekly.md)을 선택하고 미리보기와 제목을 확인한다. UTF-8 TXT·MD·Markdown 한 개, 256KiB와 2,000줄 이내를 지원한다. 원본 바이너리는 보관하지 않는다. 일반 문서로 저장되면 본문을 수정하고 검토 요청한다.
3. 팀장은 검토 열이나 목록의 검토 필터에서 문서를 열어 승인 또는 반려한다. 반려한 일반 문서는 수정 후 재요청할 수 있다. 타 부서 계정은 문서를 열 수 없고 대표는 확정 전 조회할 수 없다.
4. [자동 보고서](apps/document/LEARNING_REPORTS.md)는 생성 후 검토 상태이며 모든 상태에서 본문 수정이 잠긴다. 반려 시 사유를 확인해 원천 데이터를 보완한 후 새 요청으로 생성한다. 기존 확정 문서는 유지한다.
5. 확정된 학부모 보고서에 한해 담당자가 [메일](apps/document/PARENT_MAIL_API.md)을 요청하고 이력을 확인한다. 발송 직전 LMS 수신 동의를 다시 확인한다. 로컬 기본값은 발송과 내보내기가 꺼져 있다. 실제 테스트는 SES 샌드박스 안에서 팀이 인증한 수신함으로만 진행한다.

LMS 시드는 LMS 전용이다. Document 대시보드를 채우려면 [이벤트 수신과 집계](apps/document/README.md)가 필요하다. Qwen, ABSA, AI LAB, S3, SES와 메시징 워커는 위 기본 실행에 포함되지 않는다. 원문 저장은 모델 없이 사용할 수 있다. [AI 보고서 생성](apps/document/README.md#업로드-자료로-ai-보고서-작성)은 Document의 사내 Qwen 연결이 필요하다. 6,000자 이내 파일을 선택하고 AI 보고서 생성을 누른 뒤 원문과 인용을 대조하고 요약을 수정한다. 초안 저장 후 일반 문서로 검토를 요청한다.

## 상태 확인과 추적

~~~sh
for port in 3000 3001 4010 4020 4030; do
  curl -fsS "http://localhost:$port/health"
done
~~~

웹은 프로세스 응답, API는 자기 DB의 SELECT 1까지 확인한다. 정상 응답은 HTTP 200과 status=ok, ISO timestamp다. DB 장애는 503으로 처리한다. 내부 Document 4021의 /health는 별도 Indexer 인증을 유지한다. 이 점검으로 큐, 모델, 실제 발송 상태까지 판단할 수 없다.

OTEL_SDK_DISABLED=false와 OTEL_EXPORTER_OTLP_ENDPOINT를 함께 설정하면 OTLP HTTP 전송이 활성화된다. 수집기 기본 URL에는 /v1/traces를 덧붙이지 않는다. OTEL_SERVICE_NAME은 프로세스별로 구분한다. 기본 이름은 identity, document, lms-api, papers-web, lms-web이다. /health는 공용 HTTP 추적에서 제외한다. 접근 로그와 트레이스는 trace_id로 연결하고 파일 본문, 반려 사유, 토큰, 비밀번호는 추적 속성에 추가하지 않는다.
