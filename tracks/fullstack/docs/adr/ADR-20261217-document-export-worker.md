# Document 내보내기 워커

- 상태: 사용자 요청으로 구현. 운영 적용·배포는 별도.
- 요청: 내보내기 워커를 구현하고 실제 PDF/CSV 다운로드를 검증 후 커밋한다.

## 결정

`apps/document`의 별도 Nest application context 진입점 `dist/exports/main.js`를 사용한다. 기존 HTTP API와 프로세스를 분리하고 Document 전용 DB 계정을 사용한다. 공개 API 계약은 유지한다. 015는 변경하지 않고 016에 처리 횟수, lease, 정리 시점을 추가한다.

기존 Outbox publisher에 명시적인 이벤트 선택을 추가한다. 기본값은 기존 `document.document.changed`만 처리한다. 별도 프로세스에 `DOCUMENT_OUTBOX_EVENT_TYPE=document.export.requested`를 설정하면 export만 SNS에 보낸다. SQS는 raw delivery 및 type 필터로 구독해야 한다. 기존 큐의 메시지를 임의로 비우거나 다른 소비자를 중지하지 않는다.

기본값: 처리 lease 180초, SQS visibility 240초, 최대 처리 3회, PDF 프로세스 30초, S3 업로드 20초, 파일 최대 100MiB. 동일 작업에 대한 동시 수신은 DB 잠금/lease로 선점하고 완료 쓰기는 lease token으로 제한한다. 파일 업로드 뒤 DB 응답이 유실되어도 ready에 기록된 동일 VersionId는 삭제하지 않는다. 완료/실패/만료만 ACK하며 그 외에는 재전달한다. 잘못된 메시지·없는 작업은 ACK하지 않고 큐 DLQ 정책에 맡긴다.

렌더링 전후 및 업로드 후 Identity 내부 API에서 요청자 활성/부서/역할을 확인하고 현재 원문의 삭제·버전을 확인한다. 로그인 쿠키/토큰을 작업에 보관하지 않는다. 서명 링크 발급은 기존 API의 세션·권한 재검사를 유지한다.

PDF는 Chromium headless의 A4 인쇄를 사용한다. 별도 JS 패키지 없이 Node child_process로 실행하며 Docker 이미지에는 Chromium과 Noto CJK 글꼴을 설치한다. 브라우저 sandbox를 끄지 않는다. 사용자 HTML/URL/CSS를 실행하지 않고 검증된 블록의 텍스트와 표를 이스케이프해 렌더링한다. 외부 첨부 파일은 설명만 표시하며 외부 URL은 가져오지 않는다. 런타임에는 Chromium sandbox를 지원하는 보안 설정이 필요하다. 웹 화면의 임의 CSS/차트까지 픽셀 단위로 복제하는 기능은 아니다.

CSV는 공유 정형 보고서 스키마를 검사한 뒤 한글 UTF-8 BOM/CRLF로 만든다. 원본 로그·보호자 이메일·동의 필드를 추가하지 않으며 따옴표/개행과 수식 삽입을 처리한다. null 점수는 빈 값, 실제 0점은 0으로 보존한다.

버전 관리 S3에 암호화/비공개 캐시 지시/메타데이터와 함께 올리고 VersionId를 완료 상태에 저장한다. 만료 작업은 파일 버전을 삭제한 뒤 스냅샷을 비우며 요청 ID 기록은 남긴다. 업로드 응답 유실이나 중단으로 알려지지 않은 고아 버전은 S3 prefix의 현재/과거 버전 수명 주기 정책으로 정리해야 한다.

## 운영 연결 전 조건

015/016 적용, API와 워커의 버킷 설정, worker의 S3 PutObject/DeleteObjectVersion/GetBucketVersioning와 API의 GetObjectVersion, SQS 수신/삭제/속성 조회, Identity 내부 접근 정책이 필요하다. export publisher는 SNS Publish 권한이 필요하다. SQS DLQ/redrive, raw SNS 구독/type 필터/소스 토픽 전용 큐 정책, 버킷 현재/과거 버전 만료 정책도 준비한다. 이 변경은 배포 설정·IAM·SNS 구독·운영 DB를 변경하지 않는다.
