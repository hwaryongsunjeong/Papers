# Document 내보내기 API

자동 보고서는 확정된 버전만 내보낼 수 있다. 검토·반려 상태는 409 INVALID_TRANSITION으로 거절한다. 일반 문서의 기존 내보내기 권한은 유지한다.

구현: 요청·상태·서명 다운로드 API, PDF/CSV 생성 SQS 워커, export Outbox 발행 모드. 기본 요청은 비활성이며 운영 015/016·권한·큐 구독·워커 배포를 완료한 뒤 활성화한다. 아래 과거 API 검증 기록과 현재 워커 검증 범위를 구분한다.

## HTTP 계약

모든 경로는 Identity 세션 쿠키를 사용한다. POST는 기존 허용 Origin과 `X-CSRF-Token`도 필수다. 응답은 `Cache-Control: private, no-store`이며 공유 Zod는 `packages/schemas/src/document/v2/exports.ts`다.

| 메서드 | 경로                        | 응답                                                    |
| ------ | --------------------------- | ------------------------------------------------------- |
| POST   | `/v2/documents/:id/exports` | 202 `DocumentExport`                                    |
| GET    | `/v2/exports/:id`           | 200 `DocumentExport`                                    |
| GET    | `/v2/exports/:id/download`  | 200 `{url,expires_at,filename,content_type,size_bytes}` |

POST 예시:

```json
{
  "request_id": "10000000-0000-4000-8000-000000000001",
  "format": "pdf",
  "expected_version": 1
}
```

- `request_id`: 재시도에는 동일 UUID, 새 작업에는 새 UUID. 동일 키의 다른 입력은 409. 재시도도 202이며 이미 진행된 상태를 반환할 수 있다.
- `expected_version`: 현재 문서 버전. 변경되었다면 409이며 새 문서를 확인해야 한다.
- PDF는 현재 조회 가능한 문서, CSV는 `lms_summary`/`lms_parent`와 공유 CourseReportData v1로 저장된 `lms_course`를 허용한다. 강좌 보고서의 예전 프리뷰 형식/누락·잘못된 스냅샷은 접수 단계에서 422로 거절한다. 그 외 CSV도 422.
- 공통 응답: `id,document_id,source_version,format,status,created_at,expires_at`.
- `queued`/`processing`/`expired`는 추가 필드 없음. `ready`는 `size_bytes`, `failed`는 안전한 `error_code`만 포함한다. DB 진단, 본문, 요청자 정보, S3 key/VersionId를 상태 응답에 포함하지 않는다.
- 자기 작업만 조회/다운로드할 수 있다. 현재 원문 권한도 필요하다. 같은 부서 동료나 관리자라도 다른 사람의 작업을 대신 열 수는 없고 자기 요청을 만들어야 한다.
- 다운로드는 API가 파일을 중계하지 않고 비공개 S3의 버전이 고정된 HTTPS 서명 URL을 반환한다. 파일명은 `document-<export_id>.pdf|csv`. 링크는 최대 60초, 작업은 요청부터 24시간 유효하다. 링크를 로그/분석 이벤트에 기록하지 않는다.
- 원문이 수정된 기존 파일은 다운로드 409로 차단한다. 상태 조회는 고정된 `source_version`을 보여준다. 원문 삭제/접근권한 회수는 상태와 다운로드 모두 404다.

주요 오류: 400 잘못된 요청, 401 세션 없음/비활성, 403 CSRF/Origin/비밀번호 변경 필요, 404 문서·작업 접근 불가, 409 `VERSION_CONFLICT`/`IDEMPOTENCY_CONFLICT`/`EXPORT_NOT_READY`/`EXPORT_SOURCE_CHANGED`, 410 `EXPORT_EXPIRED`/`EXPORT_FILE_UNAVAILABLE`, 422 `EXPORT_FORMAT_UNSUPPORTED`, 503 `EXPORT_NOT_ENABLED`/`IDENTITY_UNAVAILABLE`/`EXPORT_STORAGE_UNAVAILABLE`/`EXPORT_FILE_INVALID`.

## 저장·워커 인계

015는 `document_export`를 추가한다. 기존 API의 document와 같은 스키마에 저장하며 요청 UUID는 사용자별 유일하다. 요청 당시 `snapshot`은 `{version:1,document_id,source_version,kind,title,body,report_data}`다. `body`는 원본 DB의 본문 envelope(JSON sections/blocks), report_data는 원본 구조화 보고서 값이다. 스냅샷을 원본 서비스 간 DB 접근으로 읽지 않는다. doc_export는 같은 Document 도메인 워커로서 이 테이블을 사용한다.

원자적으로 추가되는 Outbox는 `event_type=document.export.requested`, `event_id=export_id`, `aggregate_id=export_id`이며 payload에는 export_id/document_id/source_version/format만 있다. 기존 changed-event publisher가 이 이벤트를 처리한다고 가정하면 안 된다. 별도 전달 연결이 필요하다.

## 워커 실행과 처리

```sh
# 별도 Outbox 프로세스: 기본 publisher는 기존 changed 이벤트만 처리한다.
DOCUMENT_OUTBOX_EVENT_TYPE=document.export.requested pnpm --filter @papers/document start:publisher
pnpm --filter @papers/document start:export-worker
```

016은 attempts/lease_token/leased_until/cleaned_at을 추가한다. 작업을 DB 잠금으로 선점하고 180초 lease, SQS visibility 240초, 최대 3회 처리한다. 완료/실패/만료를 커밋한 뒤 ACK하며 busy/retry/lease_lost와 잘못된 메시지는 ACK하지 않는다. 원문 삭제/버전 변경/요청자 비활성 또는 부서 권한 회수는 SOURCE_UNAVAILABLE이다. Identity 통신 장애는 제한적으로 재시도한다. 렌더링 전후·업로드 후 권한을 확인한다. 늦게 완료된 워커는 lease token 검사로 ready를 덮어쓸 수 없다.

PDF는 Chromium sandbox를 유지한 A4 인쇄다. 섹션 제목과 중첩 목록의 순서·번호를 보존한다. 본문 HTML이나 외부 URL을 실행하지 않으며 외부 첨부는 이름과 설명만 표시한다. 통합본과 학부모용은 저장한 report_data로 본문을 구성하고 강좌 보고서는 확정 본문을 쓴다. CSV는 UTF-8 BOM, CRLF, 따옴표 이스케이프와 수식 삽입 방어를 적용한다.

S3 업로드의 실제 VersionId·크기를 ready 상태에 저장한다. 메타데이터 `export-id`, `source-version`과 MIME을 다운로드 시 대조한다. 워커는 1분마다 만료 작업의 알려진 파일 버전을 삭제하고 스냅샷을 비운다. 요청 ID와 상태 기록은 보존한다. 업로드 응답 유실/중단으로 DB가 모르는 고아 버전까지 정리하려면 S3 현재/과거 버전 수명 주기 정책이 필요하다.

## 운영 활성화 전 준비

015/016 적용, worker 및 Outbox/SNS/SQS 연결을 먼저 완료한다. API 환경은 `DOCUMENT_EXPORT_BUCKET`, `AWS_REGION`, 마지막으로 `DOCUMENT_EXPORT_REQUESTS_ENABLED=true`. API IAM은 해당 prefix의 버전별 Head/Get 조회에 필요한 `s3:GetObjectVersion`으로 제한하고 워커의 쓰기 역할과 분리한다. 버킷 public access block/버전 관리/만료 정책이 필요하다. 워커는 `DOCUMENT_EXPORT_QUEUE_URL`, `IDENTITY_INTERNAL_URL`, `DOCUMENT_EXPORT_BUCKET`, `AWS_REGION`, Document DB 환경이 필요하다. Chromium 기본 경로는 `/usr/bin/chromium`, 로컬은 `DOCUMENT_EXPORT_CHROMIUM_PATH`로 지정한다. Docker 이미지에 Chromium/Noto CJK를 포함하며 sandbox 지원·임시 디스크·메모리 예산을 배포 환경에서 확인해야 한다.

워커 IAM: prefix의 `s3:PutObject`, `s3:DeleteObjectVersion`, 버킷 `s3:GetBucketVersioning`, 큐 `sqs:ReceiveMessage/DeleteMessage/GetQueueAttributes`. publisher는 SNS Publish. SNS 구독은 `type=document.export.requested`, raw delivery와 소스 토픽 전용 SQS 정책을 사용한다. DLQ/redrive 설정은 필수다. 이번 변경에는 인프라 매니페스트·큐·버킷 생성·운영 DB 적용을 포함하지 않는다.

## 검증 실행

공유 schemas/server 및 Document 빌드 후:

```sh
pnpm --filter @papers/schemas test
pnpm --filter @papers/document test
EXPORT_TEST_LOCAL_DOCKER=1 node apps/document/scripts/check-export-api.mjs
```

마지막 명령은 기존 `paperbird-local-mysql`의 자격증명을 메모리로만 읽고 로컬 임시 DB를 생성/삭제한다. Docker I/O 오류 등으로 실행 불가능하면 승인된 테스트 DB 환경을 주입하고 `EXPORT_TEST_DB=1`로 실행할 수 있다. 이 모드는 무작위 접두어 테이블 3개만 생성/사용/삭제하며 앱 원본 테이블이나 마이그레이션 이력을 수정하지 않는다. RDS에서는 실제 호스트명 인증서 검증/TLS를 유지해야 한다.

실제 Nest HTTP/MySQL로 권한·CSRF·동시 멱등·Outbox 실패 롤백·스냅샷·상태 전이·만료·다운로드 전후 권한 재검사를 확인한다. Identity HTTP와 S3는 명시적 대역이다. S3 단위 테스트는 실제 SDK 서명을 검증하고 HeadObject 네트워크만 대체한다. 실제 PDF 렌더링/파일 업로드/SNS/SQS 전달 검증은 이 범위에 포함하지 않는다.

## 이번 구현 검증 결과 (2026-12-17)

- 공유 스키마 테스트 22파일/76개, Document 테스트 14파일/44개 통과.
- 두 패키지 타입 검사·린트, 공유 스키마/Document 빌드, 변경 파일 포맷 검사 통과.
- 실제 RDS TLS 연결과 임시 접두어 테이블 3개에서 HTTP 통합 검증 통과. 동시 요청 6개의 동일 작업/Outbox 1건, 오류 주입 시 롤백과 재시도, 부서·대표·요청자 권한, 비활성/비밀번호 변경/CSRF, 불변 스냅샷, 완료/실패/만료, 다운로드 도중 삭제·Identity 장애를 검사했다.
- 테스트의 `Request failed Error UNCLASSIFIED` 한 줄은 의도적인 Outbox 저장 실패 주입이며 검증은 종료 코드 0이다. 테스트 테이블은 모두 삭제했다. 기존 애플리케이션 테이블/마이그레이션 이력은 변경하지 않았다.
- 로컬 Docker MySQL은 기존 디스크 I/O 오류로 DB 생성이 실패했다. RDS 대체 검증은 인계서의 임시 터널 Pod를 통해 수행했고 작업 후 정리했다. 노드 증설이나 다른 워크로드 변경은 하지 않았다.
- Identity/S3는 대역이며 실제 렌더링·업로드·메시지 전달·운영 활성화는 미실행이다.

## 워커 통합 검증

`check-export-api.mjs`는 016/009까지 임시 테이블에 적용하고 worker 동시 수신, lease 만료 복구, 재시도 상한, ACK 순서, 권한 회수, 원문 변경, fencing, 저장소 장애, 만료 정리와 export publisher를 검증한다.

실제 파일 검증은 위 DB 환경에 `EXPORT_TEST_S3=1`, `EXPORT_TEST_OUTPUT=<로컬 결과 폴더>`, `DOCUMENT_EXPORT_BUCKET`, `AWS_REGION`, Chromium 경로를 추가한다. 이 모드는 실제 버전 관리 버킷에 합성 학부모 보고서 PDF/CSV를 업로드하며 실제 HTTP 다운로드 API가 발급한 HTTPS URL의 바이트·헤더·해시를 검증한다. 결과 폴더에 파일과 정확한 S3 VersionId를 기록하되 서명 URL은 기록하지 않는다. Identity는 대역이며 운영 사용자 데이터는 사용하지 않는다. S3 검증 산출물은 검사/별도 버전 삭제를 위해 보존한다.

## 워커 검증 결과 (2026-12-17)

- Document 단위 테스트 16파일/49개, 타입·린트·빌드·변경 파일 포맷 검사 통과.
- 실제 RDS TLS/격리 테이블/Nest HTTP로 API 회귀와 worker 동시 중복·lease 복구·3회 제한·Identity 장애/권한 회수·원문 변경·stale worker·저장소 실패·스냅샷 정리·export Outbox 발행 모드 검증. API 테스트의 `Request failed Error UNCLASSIFIED`는 의도적인 Outbox 실패 주입이다.
- 실제 Chromium PDF 93,453바이트, CSV 593바이트를 `papers-document-exports-prod`에 올리고 실제 다운로드 API의 서명 HTTPS URL로 GET 200, attachment, 크기, 바이트 일치와 SHA-256을 확인했다. PDF 파서로 한글 학습자/강좌/점수를 검사하고 첫 페이지 이미지의 표/한글 표시를 확인했다. 일반 문서 120문단은 5페이지 PDF로 생성되고 마지막 문단·진도·상태가 보존됐다.
- 실제 PDF 산출물: `document-exports/e6a52b56-0d87-4d5d-8b23-689a348e1804/document.pdf`, VersionId `_b7USnVOgLf6fwH.L01MVWyNNcj89r.W`. CSV: `document-exports/6b6ab29e-d345-43cd-b764-ae786350ca43/document.csv`, VersionId `S9SHN.etR7rusnjxH67_5vH.w3I2MQHr`. 개인정보 없는 합성 데이터이며 검증 계정의 `s3:DeleteObjectVersion` 권한이 없어 검사 자료로 보존했다. 별도 권한으로 이 두 버전만 정리할 수 있다.
- 실제 S3/Chromium/MySQL/다운로드 HTTP는 실행했다. Identity 내부/세션 응답과 SNS publish/큐 ACK는 대역으로 검증했으며, 운영 SNS→SQS 전송·워커 Deployment·Docker 이미지 실행 검증은 미실행이다.
- 운영 조회에서 전용 버킷은 versioning/public access block 활성, export 큐·DLQ는 존재하지만 Document SNS 토픽의 export 큐 구독은 없다. 버킷 수명 주기에는 과거 버전 30일 정리만 있어 현재 객체 만료 정책을 추가해야 한다. 운영 설정은 변경하지 않았다. Chromium 컨테이너 sandbox와 종료 유예(진행 중 렌더링/업로드를 마칠 수 있도록 최소 90초 권장)는 배포 시 확인한다.

## 강좌 분석 보고서 CSV·PDF 확장

`lms_course` CSV는 확정 문서의 report_data를 요청 시 고정한 스냅샷으로만 만든다. 현재 집계나 모델을 호출하지 않는다. 강좌 개요·동일 분류/난이도 비교·단계별 진행·영상 요약/30초 구간·문항/보기별 응답·별점 분포·분석 완료/대기/실패·후기 항목·커버리지·근거/제안·개선 기록을 섹션별 행으로 출력한다. 기간/정의 버전/집계 세대/문장 출처와 단위를 포함한다. 개인별 학습 원본·보호자 주소·후기 원문은 포함하지 않는다.

UTF-8 BOM/CRLF/인용부호 처리는 기존 CSV와 같다. null은 빈 셀, 0은 숫자 0이다. 모든 셀에 공통 수식 방어를 적용한다. CSV는 여러 섹션을 담은 보고서 형식이므로 섹션마다 헤더/열 수가 다르다. 단일 정규화 데이터셋으로 자동 적재할 경우 공유 report_data 계약을 사용해야 한다.

강좌 PDF는 확정 시 저장한 본문을 그대로 렌더링한다. 이후 렌더러나 집계가 바뀌어도 새로운 본문으로 재생성하지 않는다. HTML/URL은 실행하지 않으며 기존 Chromium sandbox/CSP/파일 제한을 유지한다. 강좌 차트 전용 UI 렌더러는 이번 변경에 포함하지 않는다.

새 migration·환경 변수·큐 타입은 없다. 기존 export 요청/워커/S3 설정을 사용한다. 원문/작업 소유권·버전/만료·멱등·lease 검증을 그대로 따른다. 저장된 잘못된 강좌 CSV 스냅샷은 워커에서도 영구 RENDER_FAILED로 처리한다.

검증: `COURSE_ANALYTICS_TEST_DB=1`로 강좌 분석 통합 스크립트를 실행하면 보고서 확정 후 내보내기까지 검사한다. `DOCUMENT_EXPORT_CHROMIUM_PATH`를 지정하고 `COURSE_EXPORT_OUTPUT`을 설정하면 course.csv/course.pdf를 저장한다. 이 검증은 실제 MySQL/Nest/Chromium을 사용하지만 Identity·저장소는 대역이다. download API의 HTTPS 링크 메타데이터를 확인하며 실제 S3 링크를 다운로드했다고 주장하지 않는다.

### 2026-12-17 강좌 내보내기 검증 결과

Document 76개 테스트·타입·린트·빌드·변경 파일 포맷을 통과했다. 실제 RDS 격리 테이블에서 보고서 확정→CSV/PDF 요청→Outbox→워커→ready→다운로드 메타데이터를 검증했고, 중복 전달은 업로드 1회, 타인/다른 부서 접근은 차단, 잘못된 강좌 CSV는 422임을 확인했다. 기존 초안·집계 회귀도 통과했다. 테스트 테이블/임시 터널은 정리했다.

실제 Chromium 출력 PDF는 169,199바이트/2페이지이며 한글·표·완강 1명/50%·문항 정답률을 파싱하고 첫 페이지를 시각 확인했다. CSV는 81행을 Python csv로 재파싱해 BOM, 분모/0/50점/구간 66.67%와 항목 집계가 스냅샷과 일치함을 확인했다. 변경된 현재 집계 제목은 두 파일에 나타나지 않았다. Identity·저장소는 대역이며 실제 S3 업로드/HTTPS 다운로드는 이 검사에 포함하지 않는다.
