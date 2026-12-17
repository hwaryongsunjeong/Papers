# Document 내보내기 API

구현: API와 영속 접수 기반. PDF/CSV 파일 생성 워커·실제 SNS/SQS 발행·운영 S3 연결은 아직 없다. 기본값으로 요청이 비활성화되어 있으며, 배포만으로 파일이 생성되지 않는다.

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
- PDF는 현재 조회 가능한 문서, CSV는 `lms_summary`/`lms_parent`의 report_data가 있는 문서만 허용한다. 그 외 CSV는 422.
- 공통 응답: `id,document_id,source_version,format,status,created_at,expires_at`.
- `queued`/`processing`/`expired`는 추가 필드 없음. `ready`는 `size_bytes`, `failed`는 안전한 `error_code`만 포함한다. DB 진단, 본문, 요청자 정보, S3 key/VersionId를 상태 응답에 포함하지 않는다.
- 자기 작업만 조회/다운로드할 수 있다. 현재 원문 권한도 필요하다. 같은 부서 동료나 관리자라도 다른 사람의 작업을 대신 열 수는 없고 자기 요청을 만들어야 한다.
- 다운로드는 API가 파일을 중계하지 않고 비공개 S3의 버전이 고정된 HTTPS 서명 URL을 반환한다. 파일명은 `document-<export_id>.pdf|csv`. 링크는 최대 60초, 작업은 요청부터 24시간 유효하다. 링크를 로그/분석 이벤트에 기록하지 않는다.
- 원문이 수정된 기존 파일은 다운로드 409로 차단한다. 상태 조회는 고정된 `source_version`을 보여준다. 원문 삭제/접근권한 회수는 상태와 다운로드 모두 404다.

주요 오류: 400 잘못된 요청, 401 세션 없음/비활성, 403 CSRF/Origin/비밀번호 변경 필요, 404 문서·작업 접근 불가, 409 `VERSION_CONFLICT`/`IDEMPOTENCY_CONFLICT`/`EXPORT_NOT_READY`/`EXPORT_SOURCE_CHANGED`, 410 `EXPORT_EXPIRED`/`EXPORT_FILE_UNAVAILABLE`, 422 `EXPORT_FORMAT_UNSUPPORTED`, 503 `EXPORT_NOT_ENABLED`/`IDENTITY_UNAVAILABLE`/`EXPORT_STORAGE_UNAVAILABLE`/`EXPORT_FILE_INVALID`.

## 저장·워커 인계

015는 `document_export`를 추가한다. 기존 API의 document와 같은 스키마에 저장하며 요청 UUID는 사용자별 유일하다. 요청 당시 `snapshot`은 `{version:1,document_id,source_version,kind,title,body,report_data}`다. `body`는 원본 DB의 본문 envelope(JSON sections/blocks), report_data는 원본 구조화 보고서 값이다. 스냅샷을 원본 서비스 간 DB 접근으로 읽지 않는다. doc_export는 같은 Document 도메인 워커로서 이 테이블을 사용한다.

원자적으로 추가되는 Outbox는 `event_type=document.export.requested`, `event_id=export_id`, `aggregate_id=export_id`이며 payload에는 export_id/document_id/source_version/format만 있다. 기존 changed-event publisher가 이 이벤트를 처리한다고 가정하면 안 된다. 별도 전달 연결이 필요하다.

후속 워커가 해야 할 일:

1. 만료/문서 접근 정책 확인 후 작업을 lease로 선점하고 `processing`으로 전환한다. 중복 수신/재시도 정책은 후속 구현이다.
2. 스냅샷만 렌더링하고 최대 100MiB를 제한한다. 외부 URL/본문 HTML 실행을 제한하는 렌더러 정책도 함께 구현한다.
3. 버전 관리가 켜진 비공개 버킷에 `document-exports/<id>/document.pdf|csv`로 저장한다. MIME은 `application/pdf` 또는 `text/csv; charset=utf-8`. S3 메타데이터는 `export-id=<id>`, `source-version=<정수>`다.
4. 성공한 업로드 응답의 실제 VersionId와 size_bytes를 저장한 뒤 `ready`로 전환한다. VersionId 누락/문자열 `null`은 금지한다. 실패 시 제한된 재시도 후 `failed`와 `RENDER_FAILED|SOURCE_UNAVAILABLE|FILE_TOO_LARGE|STORAGE_FAILED`만 저장한다.
5. 큐 ACK는 상태 커밋 후 한다. 만료된 스냅샷과 S3 현재/과거 버전을 정리한다. URL 발급만으로 파일을 읽었다고 기록하지 않는다.

## 운영 활성화 전 준비

015 적용, worker 및 Outbox/SNS/SQS 연결을 먼저 완료한다. API 환경은 `DOCUMENT_EXPORT_BUCKET`, `AWS_REGION`, 마지막으로 `DOCUMENT_EXPORT_REQUESTS_ENABLED=true`. API IAM은 해당 prefix의 버전별 Head/Get 조회에 필요한 `s3:GetObjectVersion`으로 제한하고 워커의 쓰기 역할과 분리한다. 버킷 public access block/버전 관리/만료 정책이 필요하다. 이번 변경에는 인프라 매니페스트·큐·버킷 생성·운영 DB 적용을 포함하지 않는다.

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
