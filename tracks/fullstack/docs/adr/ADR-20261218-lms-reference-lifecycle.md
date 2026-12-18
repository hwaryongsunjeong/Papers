# LMS 기준 정보 종료·삭제 동기화

- 상태: 사용자 요청으로 로컬 구현 및 검증 완료(2026-12-18). 운영 반영 전이다. 설계 상세는 [설계 문서](../design/2026-12-18-lms-reference-lifecycle.md).
- 목적: 이력 없는 기준 정보 정정과 이력 있는 강좌 종료를 Document에 전달하되, 과거 집계·보고서·이력은 보존한다.

## 결정

Document 사본은 지우지 않고 **수명주기 표시**만 붙인다. 강좌 종료는 LMS `track.retired_at`을 강좌 기준 정보의 선택 필드로 보내고(값이 없으면 필드 생략해 기존 해시 불변), 이력 없는 항목의 삭제는 `lms.reference.updated`의 **삭제 변형**(`entity_id, revision, kind, removed_at`, 데이터 없음)으로 보낸다. 둘 다 기존 revision 규칙(더 큰 revision만 반영, 같은 revision 다른 해시는 오류, 역순·중복 안전)을 따른다. Document는 마지막 payload를 유지하고 `removed_at`만 설정하며, 같은 ID의 재생성은 더 높은 revision이 표시를 푼다. LMS 쓰기 경로는 운영 CLI(`retire:track [--restore]`, `sync:references`의 삭제 감지)다. 삭제 감지는 기본이 후보 출력이고 `--apply-removals`로만 적용한다. 학습자 누락은 이벤트 없이 중단한다.

소비자: 강좌 분석 집계는 로그가 있거나 활성인 강좌만 포함하고 `lifecycle`을 노출, 개선 기록은 활성 강좌만 신규 대상(기존 기록은 조회 유지), 종료 강좌는 LMS 목록에서 제외하고 이력 없는 학습자의 신규 시작은 409(`TRACK_RETIRED`). 보고서 초안은 종료 강좌도 허용한다.

## 검토한 대안

- 전체 스냅샷 + "이번에 없으면 삭제" 추론: 지연·부분 실패 시 누락과 삭제를 구분할 수 없다. 제외.
- Document 사본 하드 삭제: 종료를 표현할 수 없고 집계기가 `COURSE_REFERENCE_INCOMPLETE`로 실패한다. 제외.
- LMS 상태 테이블에 payload 보관: Document가 이미 마지막 payload를 가지고 있어 불필요. 제외.

## 영향·승인 필요

- DB 스키마(LMS 007: `track.retired_at`, `lms_reference_state.removed_at` / Document: `document_lms_reference.removed_at`), 공개 API 계약(LMS 목록·상세·409, Document `lifecycle`·409), 서비스 간 이벤트 계약 확장, 운영 CLI 계정 권한. 루트 CLAUDE.md §3에 따라 구현 전 팀장 확인.
- 배포 순서: Document(스키마·수신기) → LMS → CLI 실행. 구버전 수신기는 새 payload를 파싱하지 못한다.
- 인프라 변경 없음.

## 범위 밖

학습자 삭제·탈퇴·개인정보 파기(별도 설계), 섹션·콘텐츠·문항의 종료, LMS 관리 UI, 데이터 보관·파기 기한 정책.
