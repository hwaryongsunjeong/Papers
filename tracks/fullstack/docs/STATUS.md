> **현재 기준:** [기획서 v8](../../../docs/product/Papers_기획서_v8.md), [SPEC](../../../docs/SPEC.md). 아래 날짜별 기록은 당시 상태다.

# fullstack STATUS

## 2026-12-18 ABSA 재처리·모니터링과 강좌 대시보드

- [운영 명령과 대시보드](adr/ADR-20261218-absa-operations-dashboard.md)를 로컬 구현했다. LMS 008을 재사용하며 Document 강좌 목록 응답에 분석 건수와 별점 합계를 추가했다.
- 임시 MySQL과 모의 모델로 재처리 경쟁, 롤백, 지연, 서비스팀 권한 및 목록·상세 집계를 확인했다. Chrome에서 후기 영역을 320·390·1200px로 확인했다. 실제 Qwen, 운영 배포와 경보 연동은 미검증이다.

## 2026-12-18 ABSA 평가 확장 및 Document #240

- #240 머지 c88bc55, Document CI 성공, GitOps 태그 갱신 af433d4. EKS 기동과 운영 Pod 검증은 하지 않았다.
- [합성 평가](../../../apps/lms_api/REVIEWS.md)는 균형 208건과 별도 30건이다. 입력과 채점 검증, 모의 중립 응답 238건, 모델 어댑터 테스트 16건 통과. 실제 Qwen 정확도·지연은 미측정이다.
- 2026-12-18 22시 KST에 SSM 중계와 TLS로 운영 LMS 001~007 체크섬을 대조하고 008만 적용했다. 001~008 체크섬, 추가 열 4개와 review_analysis_queue 인덱스 순서, 서비스 계정의 UPDATE 실행 계획, 기존 pending 1건 보존을 확인했다. 이후 [#241](https://github.com/hwaryongsunjeong/Papers/pull/241)을 dbf46de로 머지했다. 기존 수강평은 분석하지 않았다.

## 2026-12-18 Document 보고서·내보내기와 로컬 검증

- LMS #239 머지(`d07ede1`), LMS API CI 성공. EKS 기동과 운영 배포 검증은 하지 않았다.
- 학부모 보고서에서 퀴즈 개수·채점 건수·합계를 검증한다. 강좌 보고서는 표본 부족, 동일 분류·난이도 비교, 오답 보기와 별점 분포를 보완했다. [생성기](../../../apps/document/COURSE_REPORTS.md)는 근거 누락·중복과 잘못된 문장을 거부한다. PDF의 섹션 제목과 번호 목록을 보존한다. DB·공개 API 변경 없음.
- 보고서·내보내기 단위 테스트 26건 통과. 임시 MySQL 8.4에서 Identity 001~005와 Document 001~024를 사용해 일반 문서·승인·댓글·알림·내부 권한을 확인했다. 통합 스크립트에서 SQL 주석의 세미콜론 처리를 수정했고 로컬 실행 사본에서 Docker 기동만 네이티브 MySQL로 대체했다.
- 학습 대시보드, 강좌 분석·개선 기록, 내보내기, 학부모 메일, Lab 보고서, 업무 노트, 캘린더·홈 통합 검사 통과. Chromium은 실제 실행했고 모델·외부 전송은 대역을 사용했다. 운영 Qwen 응답 품질과 처리 시간, AI Lab 연동은 클러스터 재기동 후 확인한다. SES 샌드박스와 발송 설정은 유지했다.

## 2026-12-18 LMS 데모 동의 처리와 학습자 데이터 보호

- #229의 강좌 종료·복원과 기준 정보 삭제 동기화는 main에 병합됐고 LMS API·웹 및 Document 이미지 태그도 갱신됐다. 이전 ‘운영 미적용’ 기록은 구현 당시 상태다. [EKS 종료](https://github.com/hwaryongsunjeong/Papers/actions/runs/50292044442) 후 클러스터를 다시 기동하지 않았다.
- 동의가 같으면 버전·이력·Outbox를 유지하고, 서로 다른 학습자 간 요청 ID 충돌은 409로 처리한다. 짧은 보호자 이메일 마스킹과 신규 데모 학습자 시드를 보완했다. 기존 DB와 공개 요청 형식은 바꾸지 않았다.
- 로컬 MySQL 8.4에서 LMS 001~007, 시드 보존, 학습·퀴즈·수강평·동의와 내부 인증, 강좌 종료·복원, 삭제 후보와 학습자 누락 차단을 확인했다. Docker 실행부는 임시 사본에서 네이티브 MySQL로 대체했다. 두 테스트 DB의 기준 정보 메시지 135건을 로컬 Document 수신기에 직접 전달해 중복 수신과 사본 버전·동의를 대조했다. 이번 검사는 SNS/SQS·운영 EKS·브라우저를 포함하지 않는다.
- [학습자 탈퇴·개인정보 파기 설계안](design/2026-12-18-lms-learner-erasure.md)은 검토 단계다. 실제 파기와 보존 기간 결정은 하지 않았다. LMS API 포맷·린트·타입 검사·단위 테스트 5건·빌드가 통과했다. 신규 변경은 배포 전이며, 클러스터 재기동 후 운영 메시지 전달과 수신 상태를 별도로 확인한다.

## 2026-12-18 LMS 수강평 ABSA 로컬 구현

- [LMS 008·워커 설계](adr/ADR-20261218-lms-absa.md). 사용자 제시 13개 항목, 내부 GPU 1번 Qwen3-14B 대상. 기존 수강평 API와 Document 이벤트 계약을 유지한다.
- 로컬 MySQL 8.4 LMS 001~008·Document 001~024, 모의 Gateway와 실제 Outbox 발행기에서 수신기로 직접 전달해 버전 충돌 방지·역순·중복·집계·재시도·롤백을 검증했다. 단위 테스트 15건 통과. 합성 평가 18건은 라벨 구성만 확인했다.
- EKS·운영 DB·실제 GPU·SNS/SQS는 사용하지 않았다. 공유 명세와 008 검토, Gateway 별칭·전용 토큰·워커 배포, 실제 모델 품질·부하 확인이 남았다.

## 2026-12-18 Identity 005 운영 반영과 검증

- #235 머지 → 운영 Identity 005 적용 → #236 머지 후 이미지 `67d6f64` 배포 완료. 운영 DB 001~005 체크섬, 이력 테이블 정의와 INSERT 권한, 공개 익명 요청 401을 확인했다.
- [운영 검증 기록](operations/2026-12-18-identity-reset-verification.md). 배포 이미지와 RDS 임시 테이블에서 초기화 실패 시 롤백, 재전송 시 단일 이력, 두 세션 폐기와 비밀번호 변경 강제를 확인했다. 실제 직원 계정과 운영 원본 이력은 변경하지 않았다.

## 2026-12-18 Identity v2 초기화 이력과 설정 저장

- 사용자 결정에 따라 [Identity 005](adr/ADR-20261218-identity-password-reset-events.md)에 관리자·대상·시각만 기록한다. 프로필과 알림 설정 저장은 계정 잠금 후 세션을 다시 확인한다.
- 인증 서비스 테스트 12건 및 로컬 MySQL 8.4 HTTP 시나리오 통과. Docker 이미지 저장소 오류로 임시 사본의 DB 기동부만 네이티브 MySQL로 교체했다. 이력 쓰기 실패 시 전체 롤백, 동시 재전송 시 단일 이력, 설정 격리와 세션 폐기를 확인했다.
- Identity 포맷·린트·타입 검사·테스트(39건)·빌드 통과. 운영 적용 전이다. [계약 #235](https://github.com/hwaryongsunjeong/Papers/pull/235)를 먼저 반영하고 Identity API 자동 배포 전에 운영 005 적용과 INSERT 권한을 확인한다. 공용 DB 설계서의 초기화 이력 예외는 별도 하네스 변경이 필요하다.

## 2026-12-18 Qwen 강좌 분석 보고서 비동기 전환

- [설계 결정과 배포 순서](adr/ADR-20261218-course-report-queue.md). Document 024 작업 테이블, 본인 전용 조회 API, 백그라운드 생성과 웹 상태 조회를 로컬 구현했다. 기존 문서 확정과 PDF·CSV 경로는 유지한다.
- 공유 스키마·Document·웹 검사와 임시 MySQL 통합 검사를 통과했다. Chrome 종료 시간 초과로 내보내기 검사가 실패한 뒤 단독 재실행에서 CSV·PDF 모두 통과했다. 운영 적용 전이며 자동 배포 전에 024를 적용하고 웹이 202 응답을 처리하도록 먼저 전환한다. 실제 GPU 기동과 공유 모델 부하 측정은 수행하지 않았다.

## 2026-12-18 #208 학부모 메일 전달 결과 운영 검증

- #226에서 추가한 이벤트 수신 기능을 운영 이미지 `ca95975`에서 확인했다. AWS SES 시뮬레이터 3건을 접수했고 워커가 연결할 메일 요청이 없는 이벤트 7건을 처리했다. 작업 큐는 비었고 기존 DLQ 7건은 보존했다.
- 연결 전용 임시 테이블에서 6종 이벤트 처리와 중복·역순 수신, 요청 상세·목록 변환을 검증했다. 실제 운영 요청과 이벤트가 연결되는 전체 흐름은 미검증이다. 샌드박스 유지, 접수 비활성. [검증 범위와 DLQ 분류](operations/2026-12-18-parent-mail-delivery-verification.md)

## 2026-12-18 #210 LMS 기준 정보 종료·삭제 동기화

- [#227](https://github.com/hwaryongsunjeong/Papers/pull/227)의 강좌 분석 변경 위에서 구현했다. 강좌 종료·복원, 동기화 시 삭제 후보 검토와 명시적 적용, 학습자 누락 중단, Document의 이력 보존과 신규 개선 기록 차단을 포함한다.
- 임시 MySQL에서 LMS 007과 Document 023, 역순·중복·재생성, 학습 이력과 강좌 분석, 개선 기록을 확인했다. Docker 이미지 읽기 오류로 LocalStack 대신 로컬 Moto의 SNS/SQS에 발행기와 수신기를 연결해 종료·삭제·복원 전달을 확인했다. 390px Chrome에서는 모의 API로 신규·기존 수강생 화면을 확인했다.
- 운영 미적용. Document 023과 수신기·소비자를 먼저 배포한 뒤 LMS 007과 발행기·API·웹을 배포한다. CLI 전용 DB 권한과 [실행 순서](../../../apps/lms_api/CONSENT_REFERENCE.md)를 확인하고 종료·삭제 명령을 실행한다.

## 2026-12-18 #226 운영 반영 및 #209 강좌 집계 안전장치

- #226 머지 전 운영 Document 001~021 체크섬을 확인하고 022만 적용했다. 웹·Document CI 통과, API·메일 워커·웹 이미지 `068fc5d` Ready 및 Argo CD Synced/Healthy를 확인했다. Document가 웹보다 먼저 갱신됐다. 접수는 비활성이며 실메일 발송과 DLQ 재처리는 하지 않았다.
- #209는 소스별 페이지 읽기와 한도, RSS 가드, 구조화 로그, 30분 초과 표시를 구현했다. 임시 MySQL에서 세 기간의 결과 일치와 실패 시 이전 스냅샷 유지, 390px 브라우저에서 경고 표시 여부를 확인했다. [부하 측정과 한계](adr/ADR-20261218-course-analytics-safeguards.md). 운영 배포 전이다.

## 2026-12-18 알림 패널 수정과 학부모 메일 전달 결과 구현

- 알림 목록 기본 여백과 링크 색상을 정리하고 종류별 아이콘과 읽음 표시를 분리했다. 로컬 브라우저에서 패널과 390px 전체 화면을 확인했다.
- [#208 설계](design/2026-12-18-parent-mail-delivery-events.md)에 따라 SES 수신·중복 제거·미확정 발송 대조와 목록·상세 결과 표시를 구현했다. 임시 MySQL과 로컬 메일함으로 검증했다.
- 운영 적용 전이다. 022 마이그레이션 → 웹 → API·워커 순서로 반영한다. 샌드박스와 접수 비활성 설정은 유지한다. 실메일 테스트는 팀이 담당한다.

## 2026-12-18 문서 댓글 영역 기존 디자인 복원·SES 샌드박스 유지 결정

- 문서 상세 사이드바 댓글(`DocumentCommentsV2`)을 기존 코멘트 디자인(`DocumentComments`·`DocumentCommentEntry`) 구조로 다시 만들었다: 헤더(제목·구분선) → 원댓글별 묶음(32px 아바타·이름·역할 칩·시각·본문, 답글은 왼쪽 선·옅은 배경으로 들여씀, 답글·수정·삭제 텍스트 버튼) → 하단 테두리 입력 상자(글자 수·⌘/Ctrl+Enter 안내·외곽선 "등록"). 답글은 "OO 님에게 답글"로 같은 입력 상자에서 쓴다. API·수정·삭제·답글 규칙·더 보기·삭제 확인은 유지했다. 상태 이력도 같은 헤더 구조로 맞췄다.
- 활동 영역 루트의 `[&_p]:m-0`이 자식 문단 margin을 덮어 기존 디자인 간격이 사라져, 루트에서 문단 초기화를 빼고 각 문단에 margin을 지정했다.
- SES 샌드박스는 해제하지 않고 샌드박스 안에서 팀이 실제 메일 테스트를 진행하기로 결정됐다(해제 신청 안 함). 테스트 준비(수신 주소 인증·테스트 학습자·접수 플래그)는 사용자 확인 후 진행한다. 검사(`/check`)·브라우저 확인은 실행하지 않았다.

## 2026-12-18 메일 전달 결과 인프라 적용·SES 샌드박스 테스트·DMARC

- 사용자가 인프라를 맡기고 plan 확인 후 apply를 승인했다. #211 Terraform을 bootstrap(정책 3 변경) → data(추가 7·변경 1) → foundation(변경 1) 순서로 저장 plan 검증 후 적용했다. 삭제 없음. [적용 결과](../../infra/docs/adr/ADR-20261218-ses-parent-mail-events.md).
- 이벤트 대상 생성 직후 SES 확인 메시지로 추정되는 1건이 메일 작업 큐에 들어와 워커가 파싱하지 못했다. 재시도 후 DLQ로 이동하며 메일 요청과 무관하다. 배포 순서 판단에서 이 확인 메시지를 놓쳤다.
- SES 시뮬레이터로 한글 제목·PDF 첨부 Raw MIME 3통 접수를 확인했다. DMARC 레코드가 없어 `_dmarc.paperbird.cloud` TXT(`p=none`)를 Terraform으로 추가한다. 실제 메일함 확인과 샌드박스 해제 신청은 사용자 확인 후 진행한다. 수강평 감정 분석(ABSA)은 담당 범위가 아니다.

## 2026-12-18 오목이 프로필 레이아웃·게시물 재디자인

- 운영 확인에서 프로필 아바타가 배너 뒤로 가려지고 예시 질문 버튼 테두리가 사라졌다. 배너가 `relative`로 아바타 위에 그려졌고, 채팅 루트(`omokPanelChat`)의 `[&_button]:[border:0]`이 시트 안 버튼 테두리를 지웠다. 아바타에 쌓임 순서를 주고 테두리는 목록 요소에 두었으며, preflight가 없어 버튼 기본 배경이 생기지 않도록 투명 배경을 명시했다.
- 게시물 탭을 고정 게시물(아이콘·문구·화살표 카드형 예시 질문 목록)과 배너 일러스트 카드 게시물로 다시 구성했다. 지어낸 수치·동작 없는 버튼은 넣지 않았다. 검사(`/check`)·브라우저 확인은 실행하지 않았다.

## 2026-12-18 문서 활동·보고서 진도·오목이 화면 수정

- 문서 상세 사이드바의 상태 이력·댓글: 전역 CSS에 Tailwind preflight가 없어 브라우저 기본 목록 번호·문단 여백이 남고, 넓은 카드(`p-8`)가 패딩 있는 사이드바 안에 들어가 이중 여백이 생겼다. 활동 영역에서 목록·여백을 초기화하고 기존 코멘트 섹션처럼 구분선·간격만 쓰도록 바꿨다.
- 보고서 강좌별 진도(`PercentBars`): Recharts 라벨 폭 88px·행 36px 고정으로 실제 긴 강좌명이 겹쳤다. 행마다 강좌명(단어 단위 줄바꿈)·값·전체 폭 막대를 쌓는 HTML로 바꿨다(학부모·통합본 보고서 공통).
- 오목이 채팅 말풍선(떠 있는 창, 오목이 화면 답변·질문)에 단어 단위 줄바꿈(`break-keep`)을 추가하고 긴 URL은 계속 끊기게 했다.
- 오목이 프로필을 X형 SNS 프로필로 재구성했다(배너·아바타·메시지 버튼·공식 배지·해시태그·메타 줄, 게시물/소개 탭, 고정 게시물 예시 질문 → 입력창 채움). 지어낸 수치는 넣지 않았다. 기존 "대화하기" 버튼은 `.floatingOmokChat` 안에서만 스타일이 적용돼 떠 있는 창에서 버튼 모양이 없었다. 사용하지 않는 프로필 스타일 키 8개를 정리했다.
- 통합검색은 기획서 v8(오목이: "통합검색·챗봇")에 있는 기능임을 확인했다.
- 타입·린트·테스트·브라우저 확인은 실행하지 않았다(검사는 `/check` 스킬로만 실행).

## 2026-12-18 학부모 메일 전달 결과 인프라 경로 수정·Terraform 작성

- 사용자 결정(1안)으로 메일 전달 결과 설계를 개정했다. 새 큐·DLQ 없이 SES 이벤트를 기존 `papers-document-parent-mail-jobs`로 받고 워커가 메시지 모양으로 분기한다. 기존 토픽의 AWS 관리형 키는 SES가 게시할 수 없어(AWS 문서 확인) 전용 고객 관리형 KMS 키로 암호화한 새 토픽 하나만 둔다. [설계](design/2026-12-18-parent-mail-delivery-events.md), [infra ADR](../../infra/docs/adr/ADR-20261218-ses-parent-mail-events.md).
- Terraform(infra 트랙 경로)을 작성했다: data(구성 세트·KMS 키·토픽·기존 큐 구독·큐 정책·outputs), foundation(메일 워커 SES 구성 세트 권한), bootstrap-cicd(plan·destroy 권한 추가, apply 데이터 정책은 크기 한도에 맞춰 `Sid`를 주석으로 바꾸고 같은 정책에 SES·KMS 생성·별칭 권한만 추가, 키 관리 권한은 키 정책이 직접 부여). fmt/validate/plan·적용은 실행하지 않았다. 적용은 팀장 확인 후 bootstrap → data → foundation 순으로 수동 워크플로에서 한다.

## 2026-12-18 LMS 기준 정보 종료·삭제 동기화 설계

- LMS 동기화는 upsert 스냅샷뿐이라 삭제·종료가 Document에 전달되지 않고, 이력 있는 항목은 외래키(RESTRICT)로 LMS에서 지울 수도 없음을 확인했다. 범위는 이력 없는 항목 정정과 이력 있는 강좌 종료(학습자 파기는 별도 설계). 사본은 지우지 않고 수명주기 표시(`retired_at`·삭제 변형·`removed_at`)만 붙이는 방식으로 설계했다. [설계](design/2026-12-18-lms-reference-lifecycle.md), [ADR](adr/ADR-20261218-lms-reference-lifecycle.md).
- 사용자 설계 승인을 받았다. 구현은 시작하지 않았다. DB 스키마(LMS 007·Document 컬럼), 공개 API 계약, 이벤트 계약 확장, 운영 CLI 계정 권한은 팀장 확인이 필요하다. 배포 순서는 Document → LMS → CLI다.

## 2026-12-18 강좌 분석 집계 안전장치 설계

- 학습자 수백 명(기준점 17만 로그) 규모에서 집계 워커(메모리 한도 512Mi)가 OOM 또는 20만 행 캡에 걸리는 위험을 합성 부하로 측정하고 설계했다. 28만 로그에서 최대 RSS 566MB로 한도를 넘었고 계산 시간은 문제가 아니다. 전체 재집계는 유지하고 메모리 피크 감소·메모리 가드·구조화 용량 로그·`stale` 표시를 넣는다. [설계](design/2026-12-18-course-analytics-safeguards.md), [ADR](adr/ADR-20261218-course-analytics-safeguards.md).
- 사용자 설계 승인을 받았다. 구현은 시작하지 않았다. 공개 API 계약(`stale` 선택 필드) 팀장 확인이 필요하다. DB 스키마·인프라 변경은 없다(수용 기준 미달 시에만 메모리 한도 상향 요청). 증분 집계·강좌별 청킹·페이지네이션은 용량 트리거 충족 시 후속이다.

## 2026-12-18 학부모 메일 전달·반송 결과 수신 설계

- `sent`(SES 접수) 이후의 전달·반송·불만 결과를 받는 설계를 작성하고 사용자 승인을 받았다. SES 구성 세트 → SNS → 전용 SQS(+DLQ) → 기존 메일 워커 소비, append-only 이벤트 테이블과 요약 컬럼, 순서 무관 병합, `DELIVERY_UNKNOWN`의 `sent` 승격, 화면은 상태 표시만. [설계](design/2026-12-18-parent-mail-delivery-events.md), [ADR](adr/ADR-20261218-parent-mail-delivery-events.md).
- 구현·마이그레이션 022·인프라는 시작하지 않았다. DB 스키마, 공개 API 계약(`delivery` 선택 필드), 인프라(구성 세트·SNS·SQS·IAM, 토픽 암호화 방식)는 팀장 확인이 필요하다. 현재 IAM은 구성 세트 ARN을 허용하지 않아 추가해야 한다. 직원 알림·재발송은 후속이다.

## 2026-12-18 학부모 메일 화면 운영 배포

- 승인된 #206을 de9b387로 머지하고 웹 CI·이미지 발행·GitOps 배포를 완료했다. 새 웹 Pod Ready 1/1 및 Argo CD Synced/Healthy 확인.
- 실제 운영 서비스팀 세션에서 메일 확인/목록 조회, 접수 비활성 차단·빈 목록·새로고침·포커스 복귀·390px 화면을 검증했다. 메일 API는 GET만 호출했다. 실제 발송/예약/취소·개별 상태/이력 변화는 미검증이며 활성 설정은 유지했다. [운영 기록](operations/2026-12-18-parent-mail-production.md).

## 2026-12-18 학부모 전송 화면 후속 연결

- 보고서 운영 검증 후 기존 API의 수신자 확인·즉시/예약 접수·취소·상태·이력을 기존 문서 화면에 연결했다. 동의/접수 비활성 차단, revision 기반 재확인, 동일 UUID 재시도, UTC 예약 및 취소 경합을 처리한다.
- 타입·변경 파일 린트·관련 144개 테스트와 격리 브라우저 시나리오/모바일 검증 통과. 운영 preview/list 읽기만 확인했으며 실제 메일 접수/발송·UI 배포는 미수행이다. [구현·검증 기록](operations/2026-12-18-parent-mail-ui.md).

## 2026-12-18 보고서 화면 운영 배포·실제 다운로드

- 승인된 #205를 3b6817c로 머지하고 웹 CI·GitOps 배포를 완료했다. 운영 웹/관련 API·워커 Ready, Argo CD Healthy 확인.
- 실제 서비스팀 로그인에서 통합본·학부모 보고서 생성과 저장 재조회, PDF/CSV 4개·원본 로그 CSV 다운로드 및 파일 파싱·390px 화면을 검증했다. 생성 문서 2건은 보존했다. GPU 기동/메일 발송 없음. [운영 기록](operations/2026-12-18-report-ui-production.md).

## 2026-12-18 학습 보고서 생성·PDF/CSV 화면 연결

- 기존 대시보드 버튼/보고서 양식을 유지해 실제 학습 보고서 생성과 저장 문서 열람을 연결했다. 생성 실패 시 동일 UUID 재시도, 중복 클릭 방지, 칸반·홈 갱신, 동의 없음 안내를 제공한다.
- 문서 PDF/CSV 요청·상태 폴링·서명 다운로드, 실패/만료/버전 변경 복구를 연결했다. 대시보드 원본 로그 CSV는 실제 로그 API 페이지 전체를 사용하며 부분 실패 파일을 저장하지 않는다.
- 타입·변경 파일 린트 및 116개 테스트 통과. 격리 Chrome 대역 API에서 생성/재시도/다운로드/오류와 1440px·390px 기존 양식을 확인했다. 실제 운영 API/DB/워커/S3 재검증이나 배포는 수행하지 않았으며 EKS/GPU를 기동하지 않았다. [검증 범위·제한](operations/2026-12-18-report-download-ui.md).


## 2026-12-17 AI LAB 취소 운영 DB 적용

- 사용자 승인으로 #198을 79cdb365로 머지했다. EKS Stop과 동시 작업이 확인되어 사용자 지시에 따라 EKS/GPU 종료 유지, DB 적용·이미지 발행까지만 진행한다.
- SSM Bastion으로 운영 ailab 001 마이그레이션 적용, nullable DATETIME(3) 컬럼 2개 및 기존 상태 제약/데이터 보존 확인. 실제 MySQL repository 취소 상태·소유권·중복·늦은 응답·재개 차단을 격리 데이터로 검증하고 정리했다.
- AI LAB·웹 CI 및 ECR 이미지 발행 성공. main GitOps의 API/Outbox/웹 태그가 모두 79cdb365인지 확인했다. EKS Stop도 성공 완료. [운영 기록 및 다음 기동 절차](operations/2026-12-17-ailab-cancellation-release.md). 운영 Pod/로그인 UI 검증은 미수행이다.

## 2026-12-17 AI LAB 취소 · Qwen 운영 검증 완료

- AI LAB 기존 테스트 21개 + 취소 테스트 7개, 관련 웹 20개, 타입/변경 파일 린트 통과. 브라우저 390px 모의 평가 취소·결과 유지·추가 타이머 중단·가로 넘침 없음 확인.
- AI LAB 취소 API/프론트, durable cancelling/cancelled, 소유권/CSRF, 로딩·평가·채점 체크포인트와 늦은 결과 저장 차단 구현. 기존 화면 구성 유지. [설계/배포 선행 조건](../../ai/docs/adr/ADR-20261217-ailab-cancellation.md). 후속으로 운영 DB 마이그레이션까지 적용했으며 Pod 배포는 EKS 종료로 대기한다. 커밋·푸시 및 [PR #198](https://github.com/hwaryongsunjeong/Papers/pull/198) 생성, AI Lab CI 성공.
- #196/#197 머지 및 Document·웹 89a76e7 이미지 배포, SecretSynced/HTTPRoute/Ready 확인. 운영 모델 생성 시 공유 Qwen이 replicas=0으로 503, 안전한 template 대체를 확인하고 테스트 초안을 만료 처리했다. 운영 model 생성 성공으로 보고하지 않는다. 후속 사용자 승인으로 공유 Qwen replicas=1을 기동했고 GPU g6.2xlarge Spot 1대가 생성됐다. Ready 1/1 및 운영 Gateway HTTP 200, 실제 로그인 UI 초안 생성/확정 저장/새로고침/중복 확정, model 스냅샷/RDS/Outbox 발행/390px 가로 넘침 없음을 확인했다. 검증용 문서·초안을 정리했다. 이후 사용자 지시로 공유 Qwen replicas=0 및 GPU EC2 terminated를 확인했다. 앞으로 검증용 GPU는 완료 후 종료한다. AI LAB 후보 GPU는 기동하지 않았다. [운영 검증 기록](operations/2026-12-17-qwen-course-verification.md).
- #142/#143/#147/#151/#157 원본 head가 #162 원본 head 3280940의 선행 커밋임을 확인. #162는 ed4d550으로 이미 main 반영되어 다섯 PR에 근거를 남기고 중복 PR로 닫았다. 추가 머지 없음.

## 2026-12-17 Qwen 강좌 보고서 연결

- 기존 강좌 분석 버튼/보고서 스타일을 유지하며 실제 초안·확정·저장 뷰어를 연결했다. Gateway document-report/Qwen3-14B-FP8 실제 응답으로 model 보고서 생성·저장을 확인했다.
- 표본 없는 지표 제외, 구조화 출력/근거 검증, DB 전역 동시 호출 제한, 모델/프롬프트 캐시 구분, template 대체를 적용했다. 기존 API를 유지하며 작업 큐는 후속이다.
- Document 82개·관련 웹 18개 테스트, 타입/빌드/린트 및 브라우저 데스크톱/모바일 검증. 운영 이미지 변경 없이 임시 서버로 확인했으며 커밋 후 배포는 별도다.
- [구현 결정](adr/ADR-20261217-qwen-course-reports.md), [실제 검증·배포 제한](operations/2026-12-17-qwen-course-verification.md).

## 2026-12-17 Document 운영 반영

- 사용자 승인으로 #186 → #190 → #191 → #192 → #193 → #194를 머지하고 운영 RDS 015~021, API·집계/내보내기/메일/AI Lab 워커와 LMS 동의 내부 API를 배포했다.
- 실제 로그인·6개 강좌 집계·보고서 생성/확정·CSV/PDF 이벤트 전달과 S3 다운로드 확인. 내보내기 요청 활성화, 메일은 SES sandbox로 비활성 유지.
- [운영 결과·제한](operations/2026-12-17-document-production.md), [Qwen 자동 보고서 후속 계획](design/2026-12-17-qwen-dashboard-reports.md). 모델 연결은 아직 구현하지 않았다.

## 2026-12-17 Document 후속 PR 범위·머지 순서

- 완료: `16788cb` 구현과 상태 기록을 push하고 [PR #190](https://github.com/hwaryongsunjeong/Papers/pull/190)을 main 대상으로 생성했다. 확인 도중 #176이 2026-12-17 17:00 KST에 `d0dd0f7`로 머지됐으므로 현재 남은 순서는 **#186 → #190**이다. 최신 main(`#176`·`#189` 포함)과도 병합 계산상 충돌이 없었다. 이 에이전트는 머지하지 않았다.

- 사용자 요청: 완료 커밋을 push하고 main 대상 PR 생성. `feat/fullstack/lab-report-receiver`는 #186의 내보내기/학부모 메일 위에 강좌 분석(019), 보고서 초안/확정(020), 강좌 CSV, AI Lab 수신(021)을 누적한 후속 브랜치다.
- 권장 순서: #176(학습 보고서 프론트 양식) → #186(내보내기/메일 기반) → 이번 후속 PR. 필수 의존성은 #186 → 후속 PR뿐이다. #186 squash 후에는 후속 브랜치에 main을 동기화해 상속 diff를 정리한 다음 머지한다.
- #176의 실제 호출/스키마를 확인했다. v1 `learningReportDataSchema`와 #162(이미 main) 기반이며, 이번 강좌 분석/AI Lab 계약과 독립적이다. `report_data v2`는 제안 문서일 뿐 구현 선행 조건이 아니다. 실제 생성 API 연결은 #176에도 별도 범위로 명시돼 있다.
- #176 head `68c123f`와 이 브랜치의 변경 파일 교집합은 STATUS뿐이다. `git merge-tree`로 작업 트리 변경 없이 #176 및 현재 main과 각각 병합을 계산했고 충돌 없이 종료했다. 이는 코드 실행/통합 검증을 대신하지 않는다. #176 GitHub 자동 검사 항목은 조회 시 비어 있었다.
- 새 PR은 main 대상 정책을 따라 #186 상속 변경도 포함하며 의존성을 본문에 명시한다. 실제 머지·운영 마이그레이션·배포는 이번 요청 범위가 아니다.

## 2026-12-17 강좌 보고서 내보내기 push·AI Lab 보고서 수신

- 사용자 요청으로 `feat/fullstack/course-report-exports`의 `5ec3480`을 origin에 push했다. 새 PR은 만들지 않았다.
- 후속 `feat/fullstack/lab-report-receiver`에서 공유 Zod, 021 요청/Inbox, AI Lab 이벤트 수신 워커, 확정 보고서/본문/상태 이력/Document 변경 Outbox, 공개 상태·취소 및 내부 묶음 조회를 구현했다. [연결·검증 문서](../../../apps/document/LAB_REPORTS.md), [ADR](adr/ADR-20261217-lab-report-receiver.md).
- 이벤트 전 취소는 AI Lab 사용자용 읽기 API로 소유권을 검증한다. 현재 Identity 권한 확인, 요청/이벤트 멱등, lease 토큰, 제한 재시도, DLQ 성공 뒤 ACK, 취소/완료 직렬화를 적용했다.
- 공유 스키마 84개·Document 80개 테스트, 타입/린트/빌드 및 변경 코드 포맷 검사를 통과했다. 실제 RDS 격리 테이블/Nest HTTP에서 중복·권한·CSRF·취소·실패 재시도·Outbox 롤백·lease 회수·이전 워커 저장 차단·과거 이벤트 무시를 확인하고 임시 테이블과 접속 Pod를 정리했다. Identity/AI Lab은 HTTP 대역이며 실제 SNS/SQS 전달은 수행하지 않았다.
- 운영 021 적용·큐/DLQ/IAM/환경 설정·워커 배포·웹 연결은 미실행. AI Lab의 현재 상태 조회 코드는 무인증이므로 담당자가 전용 Bearer 전달을 연결해야 한다. 응답은 명세 items와 실제 호출자의 statuses를 함께 지원한다. AI 트랙 소스는 변경하지 않았다. 후속 브랜치는 로컬 커밋만 하며 push/PR은 생성하지 않는다.




## 2026-12-17 보고서 초안 push·강좌 CSV 내보내기

- 사용자 요청으로 `feat/fullstack/course-report-drafts`의 `da3823a`까지 푸시했다. 새 PR은 만들지 않았다.
- 후속 `feat/fullstack/course-report-exports`에서 기존 export API/워커에 CourseReportData v1의 CSV를 연결했다. 현재 집계/LLM을 재호출하지 않고 확정 문서 스냅샷을 사용하며, 예전 프리뷰/잘못된 형식은 접수 시 422로 거절한다. [API/검증](../../../apps/document/EXPORTS_API.md), [ADR](adr/ADR-20261217-course-report-exports.md).
- 단계·영상 구간·문항/보기·별점/후기 분석 상태·커버리지·근거/제안·개선 기록을 포함하고 null/0과 단위를 구별한다. CSV 수식 방어·BOM/CRLF를 재사용하고 PDF는 확정 본문을 유지한다. 신규 DB 마이그레이션/큐/환경 변수는 없다.
- Document 76개 테스트·타입/린트/빌드/포맷과 실제 RDS 격리 HTTP/워커 검증을 통과했다. 81행 CSV를 재파싱하고 Chromium PDF 2페이지의 한글·표·수치를 확인했다. 중복 업로드 방지·소유권/부서 차단·잘못된 CSV 거절 및 기존 집계/초안 회귀도 통과했다. 임시 테이블/터널은 정리했다. Identity·저장소는 대역이며 운영 배포·프론트 연결·실제 S3 재검증·새 브랜치 push/PR은 미실행이다.

## 2026-12-17 강좌 분석 push·보고서 초안 후속

- 사용자 요청으로 `feat/fullstack/course-analytics`의 `dec2dfa`까지 푸시했다. 새 PR은 만들지 않았다.
- 후속 `feat/fullstack/course-report-drafts`에서 공유 Zod, 020, PUT 초안 재사용·POST 확정, 24시간 본문 정리 CLI/watch를 구현했다. [API/실행](../../../apps/document/COURSE_REPORTS.md), [ADR](adr/ADR-20261217-course-report-drafts.md).
- 서버 집계·개선 기록을 스냅샷으로 고정한다. 생성기는 근거 ID에 연결된 가설/검토 제안만 작성하고 설정 없음/장애/검증 실패 시 template 출처를 명시한다. 확정은 문서·이력·Outbox·receipt와 초안 삭제를 원자적으로 처리한다.
- 공유 스키마 84개·Document 72개 테스트, 타입/린트/빌드/포맷과 실제 RDS 격리 테이블/Nest HTTP 검증을 통과했다. 권한/CSRF·재사용·소유권·롤백·동시 확정·스냅샷 불변·만료/정리·삭제 재시도를 확인하고 임시 테이블을 삭제했다. Identity/생성기는 대역이다. 운영 020 적용·실제 생성기 호출·정리 워커 배포·프론트 연결·새 브랜치 push/PR은 미실행이다.

## 2026-12-17 Document 강좌 분석 집계·조회

- `feat/fullstack/course-analytics`에서 지표 정의 v1, 공유 Zod, 019 사전 집계 테이블, 별도 집계 CLI/watch와 목록/상세 조회 API를 구현했다. [API·지표·검증](../../../apps/document/COURSE_ANALYTICS.md), [ADR](adr/ADR-20261217-course-analytics.md).
- 신규 수강 cohort·완강률·동일 분류/난이도 가중 비교, 단계별 완료 인원, 30초 heartbeat 구간·미완료 위치·되감기, 문항 응답/오답, 별점·완료 분석 항목을 집계한다. 누락/부적합 상세·미분석 상태·null 비율을 분리한다. 원천에 없는 정답 키·개념 구간·인과/AI 문장은 추정하지 않는다.
- Document 사본만 읽으며 현재 서비스팀 STAFF/LEAD만 조회한다. advisory lock/repeatable-read/원자적 세대 교체, 실패 시 이전 결과 보존, 10분 지연 이벤트 재집계를 제공한다. 초기 소스별 20만 행 제한을 문서화했다.
- 공유 스키마·Document 테스트/타입/린트/빌드와 실제 RDS 격리 테이블/Nest HTTP 검증을 수행했다. 동시 실행 차단·롤백·수신 중복/역순·지연 상세·권한·학기·과거 cutoff 거부를 확인하고 임시 테이블을 삭제했다. Identity는 HTTP 대역이다.
- PR #186 위의 후속 브랜치다. 운영 019 적용·집계/워커 배포·프론트 연결·강좌 분석 보고서 초안/확정·push/PR은 미실행이다.

## 2026-12-17 Document 내보내기·학부모 메일 push/PR

- `feat/fullstack/document-export-api`의 내보내기 Zod/API/워커와 학부모 메일 API/예약/SES 워커 구현 5개 커밋을 푸시하고 [PR #186](https://github.com/hwaryongsunjeong/Papers/pull/186)을 main 대상으로 생성했다.
- PR에 실제 검증 범위와 대역·운영 미실행 항목, 015~018 및 큐/SES/S3 배포 준비를 기록했다. 머지·운영 배포는 진행하지 않았다.

## 2026-12-17 학부모 메일 예약 실행·SES 워커

- 018 마이그레이션, due 스케줄러, 메일 Outbox 발행 모드, SQS/SES 워커를 구현했다. [실행·검증](../../../apps/document/PARENT_MAIL_WORKER.md), [ADR](adr/ADR-20261217-parent-mail-worker.md).
- PDF 생성 뒤 현재 Identity 권한과 LMS 동의·보호자 주소를 다시 확인한다. 동의 철회/주소 변경은 차단하고 일시 오류는 최대 3회 재시도한다. 실패는 DLQ 기록 후 ACK하며, 발송 시작 기록과 lease/dispatch fencing으로 불명확 발송의 자동 재전송을 막는다.
- 공유 스키마 80개·Document 56개 테스트 및 타입/린트/빌드 통과. 실제 RDS 격리 테이블에서 예약·동시 실행·취소·동의 철회·주소/원문 변경·장애·재시도·응답 유실·DB 실패·lease 복구를 검증했다. 실제 Chromium PDF와 SES SDK의 HTTP/MIME을 로컬 수신함으로 확인했고 첨부 PDF 한글/95점 및 단일 수신자를 대조했다.
- 테스트 테이블은 삭제했다. Identity/LMS HTTP·SNS/큐·SES 수신 서버는 대역이며 실제 이메일은 발송하지 않았다. 운영 018 적용·SES 발신 주소/IAM·메일 전용 SNS/SQS/DLQ·상시 배포·프론트 연결·push/PR은 미실행이다. sent는 SES 접수이며 실제 전달/반송 이벤트 수신은 후속 범위다.

## 2026-12-17 학부모 메일 접수·예약·취소 API

- 공유 Zod와 확인 조회·즉시/예약 접수·문서별 목록·단건 상태·취소·이력 API, 017 메일/이력 테이블을 구현했다. [API·검증](../../../apps/document/PARENT_MAIL_API.md), [ADR](adr/ADR-20261217-parent-mail-api.md).
- 서비스팀 전용·확정 학부모 보고서 제한, LMS 동의/수신자 사본 revision 확인, 서버 지정 주소·보고서 스냅샷, 요청자/팀장 취소, 문서 버전별 중복 및 불명확 발송 재요청 차단, UTC 30일 예약 기본값을 적용했다. 요청/취소·이력·Outbox를 원자적으로 저장하며 조회는 주소를 마스킹한다(확인 조회 제외).
- 공유 스키마 79개·Document 51개 테스트, 타입/린트/빌드/포맷 및 실제 RDS 격리 테이블/Nest HTTP 검증 통과. 6회 동시 멱등, 생성/취소 롤백, 취소 경합, 원문 삭제 뒤 취소, 권한·동의·UTC·커서·종료 상태를 확인했다. Identity는 대역이며 테스트 테이블을 삭제했다.
- 운영 017 적용·메일 Outbox 발행·due 스케줄러·SES 실행/직전 동의 확인·프론트·배포·push/PR은 미실행이다. 접수는 기본 비활성이고, 더미 주소를 포함해 실제 이메일을 발송하지 않았다.

## 2026-12-17 Document 내보내기 워커·실제 파일 검증

- `feat/fullstack/document-export-api`에 SQS/Nest 워커, export Outbox publisher 모드, Chromium PDF/정형 CSV, 버전 관리 S3 업로드, 016 lease/재시도/만료 정리를 추가했다. [API·실행·검증](../../../apps/document/EXPORTS_API.md), [ADR](adr/ADR-20261217-document-export-worker.md).
- 원문 버전/삭제·현재 요청자 권한을 재확인하고 lease fencing으로 늦은 작업의 덮어쓰기를 막는다. 3회 제한, 완료 후 ACK, Identity/저장소 장애, 만료 스냅샷 정리와 CSV 수식 방어를 적용했다. Chromium sandbox를 끄지 않으며 사용자 HTML/외부 리소스를 실행하지 않는다.
- Document 49개 테스트, 타입/린트/빌드/포맷, 실제 RDS 격리 HTTP·워커 검증과 실제 S3 PDF/CSV 서명 다운로드를 확인했다. PDF 한글·표와 5페이지 일반 문서도 파싱/이미지로 확인했다. Identity/SNS/큐 ACK는 대역이다.
- S3에는 합성 PDF/CSV 두 버전만 보존했다(버전 삭제 권한 없음, 정확한 key/VersionId는 API 문서). 운영 015/016 적용·SNS export 구독/IAM/수명 주기·상시 배포·기능 활성화·프론트·push/PR은 미실행이다. 기존 웹/API 운영 워크로드는 변경하지 않았다.

## 2026-12-17 Document 내보내기 계약·API 기반

- `feat/fullstack/document-export-api`에서 공유 Zod와 POST 문서 내보내기 요청, GET 상태, GET 다운로드 링크 API를 구현했다. 문서 버전/스냅샷·사용자별 멱등 키·작업·Outbox를 원자적으로 저장하는 015를 준비했다. [API/워커 인계](../../../apps/document/EXPORTS_API.md), [ADR](adr/ADR-20261217-document-export-api.md).
- 현재 문서 권한 및 요청자 검사, 버전 변경/삭제/만료 차단, S3 VersionId 고정·파일 메타데이터 대조·최대 60초 서명 링크를 적용했다. 기본 요청 비활성이며 렌더링/발행 워커가 준비된 뒤 명시적으로 켠다.
- 스키마 76개·Document 44개 테스트, 타입/린트/빌드/변경 파일 포맷과 실제 RDS 격리 테이블/Nest HTTP 통합 검증 통과. Identity/S3는 대역이다. 동시 멱등·Outbox 실패 롤백·권한/버전/만료·다운로드 중 권한 재검사를 확인했다. 테스트 테이블과 임시 터널을 정리했다.
- 미실행: 운영 015 적용·S3/큐/IAM 설정·렌더링 및 export 이벤트 발행 워커·API 활성화·프론트 연결·push/PR. 기존 Document publisher는 새 export 이벤트를 아직 외부 발행하지 않는다.

## 2026-12-17 PR #181 머지·운영 웹 배포 대기

- 사용자 승인으로 PR #181을 squash 머지했다(`6dd2574`). papers_web CI [49976021501](https://github.com/hwaryongsunjeong/Papers/actions/runs/49976021501)의 검사·프로덕션 빌드·ECR 발행·GitOps 이미지 태그 갱신이 성공했다.
- Argo CD는 새 이미지 태그로 Synced/Progressing이다. 일반 노드 CPU 예약 3895m/3920m, 노드 그룹 min/desired/max=1이며 웹 교체 Pod와 waypoint가 Pending이다. 기존 웹은 de9dba4로 계속 응답한다. 새 버전의 운영 화면 검증은 아직 완료하지 않았다.
- 사용자가 인프라 담당의 자원 확보를 기다리도록 지시했다. 노드 증설·웹 축소/종료·예약량 변경은 하지 않았다. 자원 확보 후 rollout/실행 이미지와 새 화면을 확인한다.
- 별도 운영 브라우저의 실제 직원 로그인으로 Identity 세션/프로필, Document d7/d30 집계·강좌·템플릿·블록·문서·알림·캘린더 10개 GET 응답 200을 확인했다. 집계 이벤트 2건/학습자 1명/영상 조회 1건/퀴즈 제출 0건이다. 조회만 수행했고 운영 데이터를 변경하지 않았다.

## 2026-12-17 학습 로그·기존 디자인 복원 push/PR

- `feat/fullstack/learning-dashboard-live`를 푸시하고 main 대상 [PR #181](https://github.com/hwaryongsunjeong/Papers/pull/181)을 만들었다. 실제 학습 로그 연결·계정 생성 모달 조정·API 화면 디자인 복원과 검증 기록을 포함한다.
- 배포 설정·DB·공개 계약 변경 없음. 기존 검증 결과와 미실행 빌드/독립 리뷰/운영 배포를 PR에 구분했다. 머지는 수행하지 않는다.
- Document 배포 설정을 확인했다. 동일 이미지로 공개 API, 내부 API, 이벤트 발행, LMS 수신, 학습 집계의 5개 Deployment를 실행한다. 이번 PR은 이 구성을 변경하지 않는다.

## 2026-12-17 실제 API 화면의 기존 디자인 복원

- 실제 API용 간소한 별도 UI를 기존 갤러리/학습 로그 카드/강좌 표/문서 용지/프로필 카드/검색·알림 스타일로 변경했다. 실제 API 호출·인증·권한·저장 흐름은 유지한다.
- 현재 API가 제공하지 않는 분석은 같은 카드 위치에 준비 상태로 표시한다. 샘플 수치나 분석 결과를 실제 데이터처럼 채우지 않는다.
- 웹 타입·변경 파일 린트/포맷, 테스트 71파일/408개 통과. 실제 직원 로그인에서 12경로의 1440px/390px 조회, 사이드바 펼침, 템플릿 기반 임시 문서 생성→수정→삭제를 확인했다. [범위·검증 기록](frontend-live-design-20261217.md).
- 운영 웹 배포·push·PR·머지는 아직 수행하지 않았다.


## 2026-12-17 학습 로그 실제 API 화면 연결

- 최신 origin/main `1d7d7a8` 기준으로 실사용 화면을 Document v2 공유 Zod 계약에 연결했다. 기간/학습자별 집계 4종, 학습자·강좌 현황, 원본 로그 이벤트 필터와 커서 조회를 제공한다. 미제공 분석 지표·CSV/보고서 생성은 운영 화면에 임의 구현하지 않았다.
- 직원 생성 모달의 버튼 폭을 동일하게 맞추고 버튼 위 24px/오류 문구 위 12px 간격을 적용했다. 오류 글자는 13px→11px. 공통 모달 CSS 적용 후 두 버튼은 96×36px이다. 데스크톱/390px 브라우저 확인 완료.
- 타입 검사와 변경 파일 ESLint/포맷, 학습 로그·계정 API 테스트 85개 통과. 실제 관리자 로그인에서 화면 접근 제한과 Document 집계 API 403을 확인했다. 서비스팀 실제 로그인에서 d7/d30 API 200과 화면 수치(2/1/1/0), 학습자 필터·새로고침 복원, 오늘 원본 3건·퀴즈 필터 빈 상태를 확인했다. [검증 및 디자인 차이 조사](learning-dashboard-live-validation-20261217.md).
- 운영 계정 생성 503은 Identity HMAC 설정 누락. 별도 인프라 PR #177을 사용자 승인으로 머지해 Secret 연결/재시작을 완료했다. 새 Pod 1/1, Argo Synced/Healthy, 키 설정 유효 여부 true를 확인했다. CPU 예약 부족으로 기존 Pod 종료 후 교체했으며 현재 정상이다.
- 프론트는 로컬 화면에서 운영 API로 검증했으며 운영 Papers 웹에는 아직 배포하지 않았다. [연결 기준](adr/ADR-20261217-learning-dashboard-live.md).

## 2026-12-16 운영 배포 준비 — EKS 종료 유지

- 최초 집계/API/워커/웹 배포 요청을 받았으나 EKS Stop #49764447853이 클러스터를 삭제 중이었다. 사용자가 이후 오늘은 종료 유지·배포 준비만 진행하도록 범위를 조정했다. 운영 최초 집계·EKS Start·실제 rollout은 실행하지 않는다.
- 사용자가 이번에 한해 PR #162 직접 머지를 승인했다. Document/Papers 웹 브랜치 CI에서 문서 3개와 웹 테스트 1개의 포맷 오류를 확인·수정하고 재실행했다.
- infra scope 커밋으로 집계 워커 GitOps Deployment를 준비했다. 기존 Document CI 이미지 갱신 대상에 포함하고 최초 replicas=0으로 두었다. 새 이미지 확인·최초 집계 성공 후 1로 활성화한다. DB Secret/CA 재사용, 공개 포트와 신규 메시징 권한 없음. [후속 실행 절차](document-deployment.md).

## 2026-12-16 강좌 개선 기록·RDS 검증 push/PR

- 사용자 요청으로 `feat/fullstack/course-improvements`를 푸시하고 main 대상 [PR #162](https://github.com/hwaryongsunjeong/Papers/pull/162)를 생성했다. #157 및 기반 #142/#143/#147/#151이 미머지 상태이므로 선행 LMS/Document 변경을 포함한 누적 PR이다. 별도 UI PR #160은 포함하지 않는다.
- 이번 추가 범위는 강좌 개선 기록 계약/API/웹, SQL 주석 분리 오류 수정, 공용 RDS 010~014 적용과 실제 DB 검증이다. 기존 PR은 닫거나 머지하지 않았다. 최신 origin/main과 merge-tree 충돌은 없었으며 병합 결과 코드 검증은 실행하지 않았다.
- 단계별 검증·Identity/브라우저 대역 범위·DB 적용 완료와 미실행 최초 집계/API/워커/웹 배포를 PR 본문에 구분했다. push/PR 단계의 전체 재검사·독립 리뷰·배포·머지는 실행하지 않았다.

## 2026-12-16 Document 010~013 RDS 적용·실제 검증 완료

- 사용자 요청으로 공용 RDS `papers-mysql/document`에 010(학습 집계)·011(정형 보고서)·012(캘린더)·013(개인 체크리스트)을 순서대로 적용했다. 001~014의 파일 해시와 적용 이력을 확인했고 최종 pending=[]이다. 기존 전용 계정/TLS 검증/EKS rds-proxy 터널을 사용했으며 자동 백업 7일·최근 1시간 내 복구 가능 시점을 확인했다.
- 정식 적용 전에 실제 RDS의 무작위 격리 테이블과 실제 Nest HTTP로 검증했다. Identity HTTP는 대역이다. 010/011은 중복 로그·KST 경계·재응시·진도·수강 집단·커서·지연 재집계·완강 보존·집계 실패 보존·보고서 동시 멱등·Outbox 실패 롤백·확정 문서 불변·빈 보고 거부가 통과했다. 로그의 의도적인 UNCLASSIFIED 오류는 Outbox 실패 주입 검증이다.
- 012는 개인/팀 권한·변경 필드 보존·동시 설비 예약·반복 일정 원자성·비공개 반복 수정 차단·즐겨찾기·부서 활동·관리자 확정 보고 집계가 통과했다. 013 검증 스크립트에 WORK_NOTES_TEST_DB=1 모드를 추가했고 동시 멱등 저장·CSRF·사용자 분리·해제/초기화가 통과했다. 임시 테이블은 모두 제거했다.
- 적용 과정에서 013 첫 줄 주석의 세미콜론을 기존 migrate가 SQL 경계로 잘라 ER_UNSUPPORTED_PS로 중단했다. 010~012 커밋과 013 미적용을 재확인한 뒤 공유 실행기를 주석/따옴표 인식 분리기로 수정했다. 기존 SQL 파일과 해시는 변경하지 않고 013만 재개했다. 공유 서버 테스트 12개·타입·린트·빌드, Document 빌드, 체크리스트 메모리 회귀·변경 스크립트 구문/포맷 검사가 통과했다.
- 적용 후 새 테이블 13개, 집계 원본 조회 인덱스 2개, report_ready, 캘린더 잠금 초기 행/외래키, 전체 이력을 확인했다. 운영 최초 집계·API/워커/웹 배포·push/PR은 실행하지 않았다. DB 스키마 적용만으로 공개 서비스가 새 API를 제공하거나 집계가 생성되지는 않는다.

## 2026-12-16 강좌 개선 기록 014 RDS 적용·실제 DB 검증

- 사용자 요청으로 공용 `papers-mysql/document`에 `014_course_improvements.sql`만 적용했다. 기존 적용 001~009의 해시를 확인했으며, 독립 기능인 미적용 010~013은 그대로 남겼다. 014는 이미 적용된 007 LMS 기준 정보에 의존한다.
- `papers-user4`와 기존 `papers-eks-admin` 역할로 실행 중인 default/rds-proxy를 재사용했다. 서비스 전용 svc_document 계정과 실제 RDS 호스트 인증서 검증을 사용하고 비밀번호는 출력/파일 저장하지 않았다. 자동 백업 7일과 최근 복구 가능 시점을 확인했다.
- 실제 RDS 무작위 격리 테이블에서 기존 HTTP 검증 스크립트의 MySQL 모드가 통과했다. 권한·CSRF·콘텐츠 소속·동시 생성 멱등·동시 수정 200/409·작성자/팀장·커서·논리 삭제를 확인했다. Nest HTTP와 DB는 실제 실행, Identity HTTP는 대역이다. 테스트 테이블은 모두 정리했다.
- 적용 후 schema_migrations 해시, 14개 컬럼, 요청 고유 키·목록 인덱스·상태 CHECK를 확인했다. DB 적용과 앱 배포는 별개이며 새 API 배포·push/PR은 이번에 수행하지 않았다.
- 인프라 인계서의 EKS Stop은 클러스터/노드/NAT를 제거한다. RDS는 유지되지만 현재 접속 수단인 rds-proxy 터널은 사라진다. 로컬 구현·단위/대역 테스트는 가능하고, 현재 경로의 RDS 작업·배포 앱 E2E·클러스터 워커 전달 검증은 EKS Start 또는 별도 승인된 접속 경로가 필요하다.

## 2026-12-16 강좌 개선 기록 API·프론트 연결

- `feat/fullstack/course-improvements`에서 공유 Zod 계약, Document 강좌/콘텐츠 조회와 개선 기록 목록·생성·수정·삭제 API, 014 마이그레이션을 추가했다. [API·검증 안내](../../../apps/document/COURSE_IMPROVEMENTS_API.md), [설계](adr/ADR-20261216-course-improvements.md).
- LMS 기준 정보 사본의 실제 ID를 사용하며 콘텐츠 소속·서비스팀 활성 계정·Origin/CSRF를 검증한다. 작성자/팀장 변경 권한, 요청 ID 멱등 생성, version 충돌 검사, 논리 삭제, 강좌별 커서 페이지네이션을 적용했다.
- 실사용 강좌 로그 화면에 실제 강좌 선택과 개선 기록 CRUD를 연결했다. 미구현 분석 통계는 시연 수치로 대체하지 않는다. 예정/완료 변경, 삭제 확인, 실패/충돌 입력 유지와 재조회, 역할별 버튼을 처리했다.
- 공유 스키마 73개·Document 42개·강좌 로그 프론트 71개 테스트 통과. 세 패키지 타입 검사, Document/스키마 린트·변경 웹 ESLint, 공유 패키지/Document/웹 프로덕션 빌드 통과.
- 실제 Nest HTTP 경로에서 인증·CSRF·강좌 소속·멱등·버전·권한·커서·삭제를 확인했다. SQL과 Identity는 대역이다. 브라우저 API 응답 주입 검증에서 실제 ID 라우팅·생성 재시도·새로고침·수정 충돌·권한·삭제·조회 장애 복구·390px 화면이 통과했다. 입력 후 레이블 이름이 달라지지 않도록 조치 내용 레이블을 명시적으로 연결했다.
- 실제 MySQL 격리 테이블 검증 모드를 준비했으나 Docker 내부 실행 파일 I/O 오류로 실행하지 못했다. 014 실제 DB 적용과 실제 MySQL 동시성 검증·배포는 후속이며, 이번에는 push/PR/배포하지 않았다. 자동 효과 비교·분석 통계·보고서/메일·오목이는 범위 밖이다.

## 2026-12-16 Document 후속 누적 작업 push·PR

- 사용자 요청으로 `feat/fullstack/work-note-checklists`를 origin에 푸시하고 main 대상 [PR #157](https://github.com/hwaryongsunjeong/Papers/pull/157)을 생성했다. Document Outbox·학습 집계/보고서 API·홈/캘린더 API와 프론트·개인 체크리스트까지 포함한다.
- #142/#143/#147/#151이 미머지 상태여서 해당 LMS·AWS 연결 변경도 포함하는 누적 PR임을 본문에 명시했다. 기존 PR을 닫거나 머지하지 않았다. 최신 origin/main과 merge-tree 기준 충돌은 없으며, main 병합/병합 결과 검증은 실행하지 않았다.
- 기존 단계별 검증 결과와 대역/실제 RDS·AWS 검증 범위를 구분해 기재했다. 이번 push/PR 단계에서 전체 검사를 다시 실행하지 않았다. 010~013 운영 마이그레이션·API/웹/워커 배포는 여전히 후속이다. 머지·배포는 수행하지 않았다.

## 2026-12-16 업무 가이드 개인 체크리스트 저장

- 사용자 후속 작업 요청에 따라 명세에 남아 있던 업무 노트 체크리스트 저장을 `feat/fullstack/work-note-checklists`에서 진행했다. [설계](adr/ADR-20261216-work-note-checklists.md), [API·배포·검증](../../../apps/document/WORK_NOTES_API.md).
- 네 가이드에 고정 항목 ID/공유 Zod 계약, Document 본인 체크 조회·명시적 체크/해제·전체 초기화 API, 013 테이블 마이그레이션을 추가했다. 최신 Identity 세션·활성 계정·Origin·CSRF를 확인하며 ADMIN을 포함한 모든 역할이 자기 상태만 처리한다. 항목별 멱등 쓰기로 별도 항목의 동시 변경을 덮어쓰지 않는다.
- 프론트 페이지 내 임시 상태를 실사용 계정에서는 API로 교체했다. 계정/가이드 분리, 재방문·새로고침 복원, 저장 중 비활성화, 실패 시 기존 체크 보존·재조회, 포커스 복귀 시 동기화를 연결했다. 문서 상태·알림·Outbox는 변경하지 않는다.
- 공유 스키마 70개·Document 37개·업무 노트 프론트 13개 테스트 통과. 세 패키지 타입 검사, 변경 웹 ESLint·포맷 및 Document/공유 스키마 린트, 공유 패키지·Document·웹 빌드 통과. 기존 캘린더 테스트의 union 타입 단언으로 만들어진 잘못된 역할/부서 fixture를 올바른 조합으로 고쳤고 해당 4개 테스트도 다시 통과했다.
- 실제 Nest/Identity HTTP 경로에서 인증·CSRF·입력 검증·멱등·사용자 분리·초기화를 확인했다. SQL은 메모리 대역이며 실제 MySQL 검증과 구분한다. 브라우저는 v2 응답 주입 방식으로 복원·계정/가이드 분리·관리자 이용·저장/초기화 실패 보존·조회 복구·390px 화면을 확인했다.
- 운영 DB/DDL 적용, push/PR/배포는 하지 않았다. 013을 포함한 미적용 마이그레이션과 Document/Papers 웹 배포가 필요하다. 보고서 양식·학습 대시보드·오목이 작업은 이번 범위에 포함하지 않았다.

## 2026-12-16 Document 홈·캘린더 프론트 연결

- 사용자 요청으로 `feat/fullstack/home-calendar-frontend`에서 선행 홈·캘린더 API를 Papers 웹에 연결했다. 직원 홈 최근 활동 탭, 관리자 보고 현황의 종류별 수·이번 주·최신 보고, 전체 캘린더·홈 달력·우측 패널이 공유 Zod 응답과 인증 세션을 사용한다.
- 일정 생성·수정·삭제, 반복 생성 및 this/series 변경, 캘린더 생성·이름/색 수정·삭제, 실제 설비 선택, 참석자 이메일 저장, 구성원 즐겨찾기를 연결했다. CSRF·version 전달, 사용자/역할/부서별 캐시, 쓰기 후 여러 화면 재조회, 권한별 버튼, 폼 보존과 재시도를 처리했다. 문서 변경·댓글 저장 후 홈 조회도 무효화한다.
- API 실패 시 프리뷰/빈 목록/0건으로 대체하지 않는다. 실제 시설 목록이 비어 있으면 가짜 회의실을 표시하지 않는다. 실서비스 참석 응답 버튼·비공개 예약을 제외한 빈 시간 단정은 제거했다. 초대 메일·참석 응답 전용 API는 이번 범위가 아니다.
- 검증: 프론트 68개 파일/394개 테스트, 타입 검사, 변경 파일 ESLint·포맷, Next 프로덕션 빌드 통과. 새 7개 테스트는 공유 계약/CSRF/수정 필드 보존/반복/삭제/설비 충돌/월 경계를 확인한다. Chrome 브라우저에서 CRUD·반복/버전·오류 시 입력 보존·설정·즐겨찾기·직원/팀장 버튼 차이·활동/집계 장애 복구·390px 화면을 검증했다.
- 브라우저 검증은 v2 응답 주입 방식이며 실제 운영 API/DB를 변경하지 않았다. 재현 스크립트는 `apps/papers_web/scripts/check-home-calendar.mjs`, 실행 방법·범위는 [API 인계](../../../apps/document/CALENDAR_HOME_API.md). 선행 실제 MySQL/HTTP 검증과 구분한다.
- 이번 범위는 구현·검증·커밋이다. push/PR/배포는 수행하지 않았다. 운영 이용에는 012 마이그레이션 및 새 Document/Papers 웹 배포가 필요하다.

## 2026-12-16 Document 홈 조회·캘린더 API

- 사용자 요청으로 `feat/fullstack/document-calendar-home-api`에서 부서 최근 활동·관리자 확정 보고 현황·캘린더 관련 14개 HTTP 메서드/경로를 구현했다. 선행 학습 보고서 브랜치 위의 후속이다. [ADR](adr/ADR-20261216-document-calendar-home.md), [API·운영 인계](../../../apps/document/CALENDAR_HOME_API.md).
- 공유 Zod, 012 마이그레이션, 캘린더/일정 CRUD·반복 this/series·설비 조회·구성원 일정 즐겨찾기를 추가했다. 개인/팀 기본 캘린더를 첫 조회 시 유일 키로 초기화한다. 개인은 본인만, 팀은 같은 부서만 조회하며 일정 변경은 작성자/같은 부서 팀장만 가능하다. 관리자도 다른 사람 개인 일정은 볼 수 없다.
- 참석자 이메일 검색·즐겨찾기는 권한을 넓히지 않는다. 초대 메일은 없다. 이메일→직원 매핑 계약이 없어 attendee user_id는 null이다. 실제 시설 목록은 임의 시드하지 않고 운영 등록된 facility만 반환한다.
- 반복은 KST 기준 1~52회, 월말 clamp와 지속 시간 보존. series 시간 변경은 선택 회차와의 차이를 적용한다. 각 회차 권한·버전·시간·설비를 검사하고 원자적으로 저장한다. 단일 DB 행 잠금으로 모든 캘린더 변경을 직렬화해 동시 예약/이동/삭제 경쟁을 방지한다. 조회는 repeatable-read로 권한·일정·참석자 정보를 읽는다. 잠금 초기화 누락 시 503으로 쓰기를 차단한다.
- 최근 활동은 미삭제 문서의 상태 이력·미삭제 댓글을 통합해 시각/종류/ID 커서로 조회한다. 관리자 집계는 확정 문서만, KST 월요일과 confirmed_at 기준으로 이번 주/종류별 수/최신 문서·LAB 보고서를 반환한다. 활동 미리보기의 이모지 경계도 처리한다.
- 공유 스키마 68개·Document 31개 단위 테스트 및 타입·린트·빌드·변경 포맷 통과. 실제 RDS 격리 테이블/실제 HTTP로 권한·CSRF, 기본 캘린더, PATCH 필드 보존, 동시 예약 한 건만 성공, 반복 충돌 전체 롤백, 개인 회차가 섞인 시리즈 일괄 변경/삭제 거부, 즐겨찾기, 활동 동률 페이지·삭제 제외, 관리자 집계를 검증했다. Identity는 테스트 HTTP 대역이다.
- 운영 DB 적용·API 배포·프론트 연결·push/PR은 하지 않는다. 012 적용과 실제 설비 등록 후 배포가 필요하다. 설비별 잠금 대신 전역 변경 잠금을 사용하므로 대규모 처리량 최적화는 후속이다.

## 2026-12-16 학습 정형 보고서 생성 API

- 사용자 요청으로 `feat/fullstack/learning-report-generation`에서 기존 학습 집계 브랜치 위에 구현했다. [설계 ADR](adr/ADR-20261216-learning-report-generation.md), [API·배포·남은 범위](../../../apps/document/LEARNING_REPORTS.md).
- 기존 구현은 정형 kind/report_data 저장·조회·편집 차단과 웹 프리뷰 수준이며 실서비스 생성 API가 없었다. 이번에는 `POST /v2/reports/learning`으로 `lms_summary`·`lms_parent`를 생성한다. 기간·학습자·재시도 키만 받고 서버 집계로 본문/구조화 데이터를 만든다.
- 활성 서비스팀 STAFF/LEAD만 생성하며 Identity 세션/Origin/CSRF를 확인한다. 문서·확정 이력·Outbox를 같은 트랜잭션에 저장한다. 생성 즉시 confirmed/수정 불가이고 기존 목록·상세에서 조회한다. 사용자별 요청 키로 동시 재시도 중복을 막고 입력 변경/삭제된 결과 재요청은 409다.
- 011은 퀴즈 목록 스냅샷·보고서 준비 표시·생성 요청 키 테이블을 추가한다. 퀴즈 목록과 평균/진도를 같은 집계 세대에서 읽으며 늦게 온 로그를 섞지 않는다. 보고서는 생성 후 재집계로 바뀌지 않는다. 보호자 이메일·동의·원본 로그 식별/기기 정보는 포함하지 않는다. 동의 없는 학습자도 생성 가능하나 발송 기능은 없다.
- 문서 메타데이터 요약 스키마는 사용자 결정대로 추가하지 않았다. 학부모용 본문 설명은 기획 기본값의 수치 기반 문장이다. 오목이 metadata/by-titles는 오목이 담당자 작업으로 분리한다.
- 검증: 공유 스키마 65개·Document 27개 테스트, 타입·린트·빌드·변경 포맷 통과. 실제 RDS의 무작위 격리 테이블과 실제 HTTP 컨트롤러로 권한/CSRF, 동시 생성·키 충돌, 본문·평균·개인정보 제외, 동의 없음, 자동 확정·편집 차단, 지연 퀴즈 분리, Outbox 실패 전체 롤백·재시도·삭제 후 재시도를 검증했다. 집계 회귀·빈 범위 생성 거부·재집계 후 보고서 불변성까지 통과했고 임시 테이블을 모두 제거했다. Identity HTTP는 대역이다. Docker 이미지 저장소 I/O 오류로 기존 격리 RDS 경로를 사용했다.
- 운영 테이블 마이그레이션·공개 API/워커 배포·프론트 버튼 연결·push/PR은 이번에 하지 않는다. 010/011 적용 후 최초 강제 집계 및 API/워커 배포가 필요하다. 강의 분석 보고서는 분석 집계/문장·초안/만료/확정 흐름, AI Lab 보고서는 실제 평가 결과 수신·생성이 남아 있다. PDF/CSV·메일도 후속이다.

## 2026-12-16 학습로그 지표·공유 Zod·Document 집계/조회

- 사용자 요청으로 `feat/fullstack/learning-dashboard-api`에서 진행했다. [지표/설계 ADR](adr/ADR-20261216-learning-dashboard.md), [API·실행·배포 인계](../../../apps/document/LEARNING_DASHBOARD.md). 선행 Document Outbox 및 main 병합 작업 위의 후속이다.
- 공유 Zod에 기간(d7/d30/term)·사용자 필터, UTC 반개구간 로그 조회·커서·정수 제한, 대시보드/로그 응답을 정의했다. 프리뷰 숫자 튜플·임의 학기·존재하지 않는 course_complete 이벤트를 그대로 가져오지 않았다.
- 010 마이그레이션에 기간 메타데이터·학습자 요약·강좌 진도·완강 보존 테이블과 조회 인덱스를 추가했다. 집계/조회 코드를 분리하고 repeatable-read, DB advisory lock, 전 기간 원자적 교체를 적용했다. 늦은 이벤트는 다음 재집계로 반영하며 소스 참조 불완전/실패 시 이전 결과를 유지한다.
- 일배치 워커는 09:00 KST 이후 전날까지 집계한다. 기본 7/30일과 명시적 학기 설정을 지원하고 동일 날짜 자동 실행은 한 번, 수동 CLI는 재집계한다. 영상 시청 중복 제거, 재응시 포함 평균, 콘텐츠 완료/강좌 완강 구분, 기간 내 최초 수강 집단과 활동 학습자 분모 구분을 구현했다.
- GET /v2/dashboards/learning, GET /v2/dashboards/learning/logs를 추가했다. Identity 최신 세션을 확인하며 서비스팀 활성 STAFF/LEAD만 허용한다. 관리자/LAB/비활성은 403, 익명 401, Identity 장애 503이다. 보호자 이메일/정답/수신 해시는 노출하지 않는다. 집계 미준비 503과 실제 빈 집계 200을 구분한다.
- 검증: 공유 Zod 63개·Document 24개 테스트(총 87개), 타입·린트·빌드·변경 코드 포맷을 통과했다. 로컬 Docker 이미지 및 실행 파일 I/O 오류 때문에 RDS Document 스키마의 무작위 test_ 접두어 테이블로 실제 MySQL/HTTP를 검사했다. 기존 서비스 테이블/마이그레이션/집계는 변경하지 않았다.
- 실제 Receiver Inbox 중복 처리, KST 경계·상한 제외, 영상 재시청·퀴즈 재응시 평균, 수강 cohort, 커서/필터 불일치 거절, 지연 수신 재계산, 학기 설정, 커리큘럼 증가 후 완강 보존, 집계 락, 실패 시 기존 결과 유지, 빈 기간을 확인했다. 테스트 세션 제공자로 실제 Identity HTTP 호출/권한 분기를 검사했으며 공개 배포 API 검증은 아니다. 모든 격리 테스트 테이블을 삭제했다.
- 배포 상태: 새 API·워커는 작업 브랜치 구현이다. 010의 운영 테이블 적용, 공개 Document 이미지 배포, 집계 워커 상시 실행, 프론트 프리뷰 교체는 아직 수행하지 않았다. 작업 중 사용자에게 기존 문서 API는 AWS 검증 완료지만 새 학습 대시보드 API는 미배포임을 구분해 설명했다.
- 한계: 첫 집계 전에 커리큘럼이 변경된 과거 완강은 현재 기준 정보만으로 복원할 수 없다. 관측된 완강은 보존하며 완전한 역사 복구에는 LMS 버전별 기준 정보/완강 스냅샷 계약이 필요하다. 가입일·활동 등급·품질 통계, 강좌 분석 상세, 문서 생성·내보내기·메일 및 화면 연결은 후속이다.

## 2026-12-16 Document 변경 Outbox 발행·실제 오목이 전달

- 사용자 요청에 따라 `feat/fullstack/document-outbox-publisher`에서 구현했다. 선행 AWS 연결 PR #151 위의 후속 작업이며 push/PR/상시 EKS 배포는 이번 범위에 포함하지 않았다. [ADR](adr/ADR-20261216-document-outbox-publisher.md), [실행·복구·인프라 인계](../../../apps/document/OUTBOX_DELIVERY.md).
- 공유 Zod에 `document.document.changed` v1 봉투·메타데이터 검증을 추가했다. 본문/추가 payload 필드는 거절하고 삭제 플래그, 문서 ID/aggregate_id 일치, 지원 타입·버전을 확인한다. 기존 계약 문서와 오목이 구현은 변경하지 않았다.
- 별도 발행 워커/SNS 전송기/수동 재예약 CLI를 추가했다. Document 변경 행만 `FOR UPDATE SKIP LOCKED`로 선점하고 60초 lease·10초 SNS 제한·2~300초 backoff를 적용한다. SNS 접수 후 published_at을 기록하며, DB 완료 기록 실패 시 동일 이벤트 ID/발생 시각으로 다시 전달한다. invalid는 DB blocked로 격리하고 오래된 lease는 타 워커의 완료 상태를 덮지 않는다.
- 기존 데이터와 이전 마이그레이션을 보존하는 009를 실제 RDS에 적용했다. 백업 7일/최근 복구 시점을 확인했고 Document 전용 계정·TLS 터널을 사용했다. AWS 메시징은 기본 papers-user4로 기존 SNS/SQS/DLQ를 재사용했다. 큐·구독·인프라 파일과 오목이 배포를 변경하지 않았다.
- 실제 공개 HTTPS API로 문서 생성·수정·검토 요청·반려·재요청·승인, 별도 draft 삭제를 검증했다. 최종 시나리오 9건 + 최초 실행/정리 7건 = 총 16건의 Outbox 발행을 확인했다. 실행 중인 오목이 소비자 로그는 indexed 5 / relabeled 8 / deleted 3, retrying/dead 0을 기록했다. 기본 큐와 DLQ의 visible/in-flight/delayed는 모두 0이었다. 기존 미발행 backlog는 건드리지 않았다.
- 최초 검증은 확정 문서 DELETE가 정책상 409여서 중단됐다. 삭제 검사는 별도 draft 문서로 분리했으며 제품 정책을 완화하지 않았다. 검증용 확정 문서만 ID·작성자·제목을 검증한 운영 정리 트랜잭션으로 soft-delete + 삭제 Outbox 기록/발행했다. 임시 문서 3개는 soft-delete, 임시 LEAD 2개는 비활성화·세션 폐기했다.
- 검증: 공유 Zod 61개·Document 20개 테스트, 두 패키지 타입/린트, 빌드와 변경 코드 포맷 통과. 실제 RDS에서 격리 Outbox로 동시 선점/재시도/invalid/lease 만료/SNS 성공 뒤 DB 실패/다른 lease 완료 방지 6개 시나리오를 통과하고 생성한 테스트 행은 정리했다. 스크립트 lint는 상대 경로 `..` 거부 후 저장소 루트 경로로 재실행해 통과했다.
- 남은 운영 작업: `node dist/events/main.js` 상시 워커 배포, Document DB 설정·`DOCUMENT_EVENTS_TOPIC_ARN`·해당 토픽 sns:Publish 권한을 인프라 담당이 연결해야 한다. 이번 검증은 로컬 발행 프로세스 → 실제 RDS/SNS/SQS → 배포된 오목이 소비자 경로이며, 새 발행 워커가 EKS에 배포됐다는 의미는 아니다.

## 2026-12-16 AWS RDS 적용·Identity/Document 실연결·LMS 배포 연결 준비

- 후속 요청으로 origin/feat/fullstack/aws-service-connection에 푸시하고 [PR #151](https://github.com/hwaryongsunjeong/Papers/pull/151)을 main 대상으로 생성했다. 기존 lms_api CI/Dockerfile을 확인했고, CI 신규 구축이 아닌 LMS 배포 매니페스트·워커·런타임 설정 연결이 남았음을 인계 문서/PR에 명시했다. 선행 #142/#143/#147은 OPEN이며 누적 diff 의존성을 표시했다. 머지·배포 CI 실행은 하지 않았다.

- 사용자 요청: API 컨테이너/EKS 배포는 인프라 담당, 풀스택은 RDS 마이그레이션·실제 LMS→Document 메시징·프론트 연결을 담당한다. `feat/fullstack/aws-service-connection`에서 준비했다. [실측·실행·인계 문서](aws-service-connection.md).
- 실제 AWS us-east-1 계정/리소스 조회: EKS/RDS available, Identity/Document 배포됨, LMS API·이벤트 워커 미배포. 기본 LMS 큐는 raw=true/필터 없음, 상세 큐 없음. 공개 Identity me 익명 401, 공개 LMS catalog는 XML AccessDenied 403.
- `eks-developer-role` AssumeRole 성공 및 papers-developers 그룹 확인. 이미 실행 중인 default/rds-proxy의 port-forward가 실제 RBAC Forbidden으로 실패했다. papers-user4의 큐 생성/구독/필터 변경은 IAM 시뮬레이션 implicitDeny. 권한을 우회하거나 IAM을 임의 확대하지 않았다.
- Secrets Manager 값을 메모리로 전달하고 RDS CA/DNS·서비스 계정·마이그레이션 해시를 검증하는 inspect/apply 도구를 준비했다. 초기 inspect는 터널 없음으로 중단됐으나, 이후 아래와 같이 권한 해결·적용을 완료했다.
- 기존 큐를 재사용하도록 진행했고 infra 파일은 변경하지 않았다. 향후 상세 큐/DLQ·구독 필터·SSM 제안만 patch로 남겼으며 미적용이다. 워커 Pod Identity/IAM·배포 입력은 인계 문서에 명시했다.
- LMS 프록시는 HTTPS 외부 Origin을 고정 설정과 비교하도록 수정하고 production 설정 누락 시 localhost fallback을 차단했다. 로컬 next start 검증을 위한 명시적 loopback Origin은 허용한다. Papers v2 프론트의 동일 origin API 경로는 이미 구현되어 있어 보존했다.
- 이후 사용자에게 부여된 papers-eks-admin 역할로 터널 접속 성공. Identity 마이그레이션 4개는 기존 적용 확인, Document 006~008과 빈 LMS 001~006을 적용하고 재조회 pending=[] 확인. LMS 시드 강좌 6·학습자 5를 저장했다. 앞선 접근 차단 기록은 해결 이전 이력이다.
- 공개 HTTPS의 실제 Identity 로그인/me·Document 목록/생성/조회/삭제 통과. 독립 임시 LEAD 계정은 비활성화/세션 폐기, 문서는 soft-delete했다. 기존 계정·암호는 변경하지 않았다.
- 임시 로컬 LMS 프로세스 + 실제 RDS에서 health/강좌/학습자/후기 목록 200 확인. EKS LMS API/워커 배포는 인프라 담당 후속이며, 실제 SNS/SQS 전달은 아래와 같이 검증했다.
- user4 기본 자격으로 기존 papers-lms-events → papers-document-lms-events를 사용해 실제 전달을 검증했다. 기준 정보 125·학습 로그 2·영상 상세 1·후기 1 = 129건의 Document 커밋과 원본/사본 해시 일치 확인. 기존 큐/구독은 변경하지 않았다. learner01 연결 검증용 데모 활동/후기는 남겼으며 실제 메일 발송은 없다.
- 중단 후 이어서 처리했고, 최종 비교 스크립트의 import 누락을 수정해 재검증을 통과했다. LMS 웹 38개·공유 서버 9개 단위 테스트, 두 패키지 타입·린트와 공유 서버 빌드, 연결 도구 린트 통과. Terraform plan/apply는 미실행이고 Docker I/O 오류로 Terraform fmt는 완료하지 못했다. 최종 기본 큐/DLQ visible·in-flight 0건, 임시 AWS 검증 API·DB 터널·관리자 kubeconfig는 정리했다.

## 2026-12-16 LMS 별점·수강평 API·프론트·Document 전달

- 후속 사용자 요청으로 `4302aeb`까지 origin/feat/fullstack/lms-reviews에 푸시하고 [PR #147](https://github.com/hwaryongsunjeong/Papers/pull/147)을 main 대상으로 생성했다. 동의·기준 정보와 수강평 변경을 포함하며, 아직 OPEN인 선행 #142/#143 변경도 diff에 포함된다. 선행 squash merge 후 브랜치 정리가 필요하다. 아래 미푸시 기록은 구현 완료 당시 상태이며, 이번에도 머지·AWS 배포는 하지 않았다.

- `feat/fullstack/lms-reviews`에서 동의·기준 정보 작업의 후속으로 구현했다. [ADR](adr/ADR-20261216-lms-reviews.md), [API·실행·검증 안내](../../../apps/lms_api/REVIEWS.md). shared Zod 계약 `2b679a2`를 먼저 커밋했다.
- LMS migration 006에 course_review/review_request를 추가했다. 수강 기록이 있는 학습자·강좌당 후기 하나, 정수 별점 1~5, 본문 1~2000자, 최초 작성 당시 완강 여부를 보존한다. 학습 이벤트와 같은 learning_lock으로 완료/최초 후기 저장을 직렬화한다.
- PUT 작성 201/수정 200, 내 후기 GET, 정렬/커서 목록 GET을 구현했다. request_id/expected_version으로 중복/동시 충돌을 처리하고 같은 내용 재저장은 버전/Outbox를 늘리지 않는다. 원본·요청·Outbox는 원자적이다. 공개 응답은 이메일/분석을 제외하며 목록·상세 별점 평균(소수 첫째 자리)과 후기 수를 실제 DB에서 조회한다.
- 본문 변경 시 text_version 증가·분석 pending·멘션 초기화, 별점만 수정하면 기존 분석을 보존한다. 실제 LLM 호출·감정 분석 작업 실행/재시도 워커는 후속이며 분석 완료를 가장하지 않는다.
- lms.review.changed 전체 스냅샷을 SNS review 속성으로 기본 큐에 전달한다. Document migration 008의 수강평 사본은 Inbox와 같이 저장하며 source_version이 큰 경우만 갱신한다. 동일 버전의 다른 내용·리뷰 ID/학습자/강좌/작성 당시 완강 여부/최초 작성 시각 충돌은 롤백한다. 멘션은 전체 교체한다.
- 강좌 상세에 별점 라디오·수강평 등록/수정·정렬 목록을 연결했다. 저장 실패 시 같은 요청/입력 유지, 오래된 버전 재조회, 학습자 전환·늦은 응답 격리, 평균/후기 수 갱신을 제공한다. 기존 명세대로 상세 진입은 course_start를 기록한다. 따라서 수강 시작 기록 저장 성공 후에는 후기 작성이 가능하며, 저장 실패/수강 없음은 서버에서 거절한다.
- 검증: shared Zod 48개, LMS API 5개, Document 18개, LMS 웹 32개(총 103개) 단위 테스트, 변경 패키지 타입·린트·포맷·빌드 통과. 실제 HTTP/MySQL에서 수강 제한, 중복/동시 요청, 완강 불변, 별점만 변경 시 분석 보존/본문 변경 시 초기화, Outbox 실패 전체 롤백, 공용 응답 필드, 정렬/커서·평균을 확인했다.
- 기존 브라우저 회귀의 카탈로그/학습자/학습 저장/동의 시나리오를 확인했고, 최종 수강평 집중 Chrome 검사에서 생성·수정·503 재시도·새로고침·409 복구·미수강 작성 제한·선택 학습자/늦은 응답 격리와 모바일 화면을 통과했다. 수강평 검증용 수강 데이터가 기존 빈 수강 시나리오에 영향을 주지 않도록 실행 순서를 분리했고, 상세 진입의 자동 course_start를 무시한 미수강 테스트 가정을 바로잡았다. 모바일 스크린샷도 확인했다.
- 격리 MySQL·LocalStack에서 수강평 집중 검사와 최종 전체 전달 검사(학습 로그/DLQ·기준 정보·수강평)를 통과했다. 최신 버전 선도착, 중복/충돌, 사본·Inbox 롤백, 원본/사본 전체 일치를 확인했다. 초기 마이그레이션/수신 시간 초과 뒤 진단을 추가하고 재검증했으며 최종 실행은 성공했다. 임시 검증 컨테이너는 정리했다.
- 소유 로컬 LMS를 백업하고 migration 006과 최소 쓰기 권한을 적용해 웹 :3001/API :4030을 재실행했다. 후기 목록/강좌 조회 200과 웹 프록시의 잘못된 PUT 400을 확인했다. 기존 사용자 후기는 생성하지 않았으며 Identity/Document 로컬 DB·프로세스는 변경하지 않았다. 로컬 Document migration 008/워커는 별도 실행 안내를 따른다.
- 공유 계약 `2b679a2`, 백엔드·Document 전달 `d33091b`, 프론트/검증 기록 순서로 로컬 커밋했다. push/PR은 하지 않았다.
- 실제 AWS 배포나 Identity 큐 변경은 수행하지 않았다. 인프라 기본 큐 필터에 review 추가 및 Document 수신 DB 권한/운영 배포는 인계 사항이다. Document의 후기 사본 기반 강의 분석 집계·보고서는 후속이다.

## 2026-12-16 LMS 보호자 동의 변경·기준 정보 동기화

- 선행 #142(학습 저장), #143(Outbox 전달)은 작업 시작 시 OPEN이다. `feat/fullstack/lms-consent-reference`에서 후속 작업했다. [ADR](adr/ADR-20261216-lms-consent-reference.md), [실행 안내](../../../apps/lms_api/CONSENT_REFERENCE.md).
- 공유 Zod에 동의 변경 요청, 공개 동의 버전, 내부 현재 동의 응답, 기준 정보 봉투를 추가했다. 원본 학습자 활동 지표·선호 디바이스·가입일 및 문항 정답/해설은 기준 정보에서 제외한다.
- LMS migration 005: 동의 버전·변경 이력·기준 정보 revision/hash, 기준 정보용 nullable Outbox log_id. POST consent는 Origin/입력을 검사하고 동의·이력·Outbox를 같은 트랜잭션에 저장한다. 중복 요청은 재기록하지 않으며 오래된 버전·동일 ID의 다른 요청은 409다.
- 기준 정보 CLI는 기존 학습자·강좌·섹션·콘텐츠·문항/보기 스냅샷을 생성하며 동일 데이터 재실행은 no-op이다. 동의 변경은 자동 발행 예약한다. 기준 정보는 SNS reference 속성으로 기본 큐에 전달한다. 원본에 없는 개념 구간·감정 분석 항목은 후속이다.
- Document migration 007과 수신 처리기는 Inbox/기준 정보 사본을 원자적으로 저장한다. revision이 오래된 메시지는 최신 사본을 덮지 않고 같은 revision의 다른 내용은 롤백한다. 브라우저에 원본 이메일/사본 테이블을 노출하지 않는다.
- 별도 내부 리스너 GET /internal/v1/learners/:id/consent는 전용 키를 요구하고 현재 이메일·동의·버전을 반환한다. 공개 서버/웹 프록시에는 내부 경로를 등록하지 않는다. 메일 발송 워커 연결과 운영 TLS/키 관리는 후속이다.
- 내 학습 화면에 동의 폼을 연결했다. 서버 상태·편집값·저장 중·실패 재시도·409 최신 정보 로드, 학습자별 상태와 다른 탭/포커스 복귀 갱신을 제공한다. 공개 이메일은 마스킹한다. 로컬 런처에는 동의 테이블 쓰기 권한과 초기 기준 정보 스냅샷 단계를 추가했다.
- 구현 중 프론트 lint의 ref 렌더 접근을 상태값으로 수정했다. 최소 권한 통합 검사에서 학습자 JOIN 잠금이 불필요한 쓰기 권한을 요구해 동의 행만 잠그고 학습자 이름은 일반 조회하도록 수정했다.
- 검증: 공유 Zod 44개, LMS API 5개, Document 18개, LMS 웹 32개(총 99개) 단위 테스트와 변경 패키지 타입·린트·포맷·빌드 통과. 실제 MySQL/HTTP에서 마이그레이션 재실행, 동의 중복/동시 충돌, 이력·Outbox 전체 롤백, SELECT 전용 내부 리스너와 인증·공개 경로 차단을 확인했다.
- 실제 SNS/SQS 호환 LocalStack에서 기존 전달 회귀와 기준 정보 최초 스냅샷·no-op 재실행·동의 변경 전달·사본 버전 일치, 역순 수신·동일 버전 내용 충돌·사본 실패 Inbox 롤백을 통과했다. 실제 AWS 배포/운영 IAM 검증은 하지 않았다.
- Chrome에서 동의 저장 503 후 같은 요청 재시도, 새로고침 유지, 409 최신 상태 복구, 학습자 전환·이메일 마스킹과 390px 가로 넘침 없음, 기존 학습자/카탈로그/퀴즈/영상 회귀를 확인했다. 모바일 스크린샷도 확인했다. 임시 통합 검증 컨테이너·자식 프로세스는 정리됐다.
- 기존 소유 로컬 LMS를 백업한 뒤 migration 004/005, seed와 기준 정보 스냅샷(학습자 5·강좌 6·섹션 12·콘텐츠 42·문항 60)을 적용했다. 새 최소 권한 런타임으로 웹 :3001/API :4030 재실행, 공개 동의 버전/마스킹 및 웹 프록시의 잘못된 동의 요청 400을 확인했다. 사용자 동의값은 변경하지 않았다. 기존 Identity/Document DB·프로세스와 실제 AWS는 변경하지 않았다. 로컬 Document migration/큐/워커 연결은 별도 실행 안내를 따른다.
- 공유 계약 `6d633c8`, 백엔드·전달 `f887fb6` 및 프론트/검증 기록 순으로 커밋했다. 이번 요청은 검증 후 로컬 커밋까지이며 push/PR/운영 배포는 하지 않았다. 선행 #142/#143 머지 후 main 기준으로 후속 브랜치를 정리해야 한다.
- 일반 문서·RAG 내부 API와 LMS 사본 수신 구현이 Document 전체 완료를 의미하지 않는다. Document CQRS 집계·대시보드 조회·정형 보고서 생성·내보내기·학부모 메일 발송은 별도 후속이다. 기존 README의 동의/학습 저장 미구현 설명을 현 상태에 맞췄다.

## 2026-12-16 LMS Outbox 발행·Document 학습 로그 수신

- PR #142는 작업 시점에 OPEN이다. 해당 학습 저장 커밋 위에서 `feat/fullstack/lms-document-events` 후속 브랜치를 만들었다. [ADR](adr/ADR-20261216-lms-document-delivery.md), [실행·운영 인계](../../../apps/document/LMS_DELIVERY.md).
- 공유 Zod에 LMS 로그/상세 이벤트 봉투를 추가했다. 모르는 필드는 무시하며 미지원 버전·타입·잘못된 payload는 처리하지 않는다. SNS/SQS 공식 SDK v3만 각 서비스에 추가했고 기존 프론트 의존성 해석 변경은 lockfile에서 제외했다.
- LMS migration 004와 별도 발행 워커를 구현했다. Outbox만 선점 잠금, 60초 임대, 10초 SNS 호출 제한, 같은 event_id 재발행, 지수 backoff, 잘못된 행 차단과 명시적 재예약 CLI를 제공한다. 원본 로그는 읽기 전용으로 조회한다.
- Document migration 006과 별도 수신 워커를 구현했다. 로그/상세 큐를 독립적으로 poll하고 사본/Inbox를 같은 트랜잭션에 저장한 뒤 메시지를 삭제한다. event_id와 log_id로 중복을 제거하고 같은 키의 다른 내용은 롤백한다. 상세 선도착을 허용한다. 실패 메시지는 삭제하지 않아 브로커 재시도/DLQ 정책을 따른다.
- 공유 계약 41개, LMS API 5개, Document 18개 단위 테스트 통과. 변경 패키지 타입·린트·포맷·빌드와 frozen-lockfile 설치 통과.
- 격리 MySQL·실제 LMS API 기록과 LocalStack 4.0.3 SNS/SQS에서 실제 발행/수신 프로세스를 실행해 전달·구독 필터·사본 일치를 확인했다. 서비스별 최소 DB 권한과 교차 스키마 접근 거부, 잘못된 Outbox 차단/재예약, SNS 실패 backoff, 동시 선점, 임대 중 선점 금지/만료 복구, 상세 선도착, 중복/내용 충돌, 사본 실패 전체 롤백, ack 유실, 미지원 버전 DLQ와 같은 ID 복구도 통과했다. 기존 LMS API 회귀도 통과했다.
- 초기 테스트의 임시 MySQL 준비 시간 초과는 테스트 전용 메모리 설정을 낮춰 해소했다. 발행기의 원본 테이블 잠금 권한 요구는 Outbox만 잠그도록 수정했다. DLQ 테스트는 즉시 재가시화와 충분한 브로커 이동 대기를 적용했다. 마지막 전체 전달 테스트가 성공했고 임시 컨테이너/자식 서버는 정리했다.
- 기존 로컬 사용자 DB/서비스와 실제 AWS는 변경하지 않았다. 운영 상세 큐/DLQ·SNS 구독 필터·IAM/KMS·워커 배포는 인프라 후속이다. 기존 로컬 런처에서 워커를 자동 실행하지 않는다. 대시보드 CQRS 집계/조회·프론트 연결은 이번 범위가 아니다. 이번 변경은 검증 후 로컬 커밋하며 push/PR/운영 배포는 하지 않는다.

## 2026-12-16 LMS 학습 이벤트·진도·퀴즈 제출 저장

- 이전 Identity/Document/LMS 누적 변경은 PR #140으로 main `d92bc24`에 squash merge됐다. 아래 이전 기록의 “로컬/푸시 미진행”은 당시 상태다. 이번 작업은 최신 main에서 `feat/fullstack/lms-learning-events`로 분리했다.
- 공유 Zod, migration 003, 실제 콘텐츠/진도 조회, 학습 이벤트 수신과 퀴즈 제출·서버 채점을 구현했다. [ADR](adr/ADR-20261216-lms-learning-events.md), [실행·API 안내](../../../apps/lms_api/README.md).
- 로그·문항별 응답·수강·완료·진도·Outbox를 같은 트랜잭션에 저장한다. 학습자별 쓰기 잠금과 같은 log_id 재전송 처리를 적용했다. 재생 위치와 시청량을 분리하고 오래된 이벤트의 위치/마지막 수업 역행을 차단한다. 영상 video_complete/퀴즈 제출로 콘텐츠 완료, 강좌 진도 90%로 완강을 저장한다.
- 학습 화면은 API 콘텐츠를 사용하며 정답은 제출 전 반환하지 않는다. 브라우저 시연 채점과 localStorage 완료를 제거했다. 저장 중/실패/동일 요청 재시도, 서버 진도 반영, 학습자 변경 초기화, 만료된 일반 이벤트 건너뛰기를 제공한다. 영상 자산은 기존 시연 플레이어다.
- 공유 스키마 39개, LMS API 5개, LMS 웹 32개 테스트 통과. 변경 패키지 타입·린트·포맷·빌드 통과. 실제 HTTP/MySQL에서 동시 중복 요청, 서버 채점/미응답, 정답 비노출, Origin·시간/입력 검증, 90% 완강 경계, 학습자 분리, 과거 이벤트, Outbox 실패 전체 롤백을 확인했다.
- Chrome에서 퀴즈 503 후 같은 제출 재시도→응시 1건, 서버 채점 결과, 영상 완료·새로고침 유지, 학습자 전환 후 미완료/위치 초기화, 모바일 가로 넘침 없음과 pageerror 없음을 확인했다. 기존 카탈로그/학습자 선택/서버 중단 복구 시나리오도 통과했다.
- 기존 소유 MySQL의 LMS 스키마를 백업하고 migration 003/seed를 적용했다. 전용 런타임에 필요한 학습 테이블 쓰기 권한만 부여하고 웹 :3001/API :4030을 재실행했다. 로컬 웹 프록시 → 새 쓰기 경로의 유효성 검사까지 확인했다. Identity/Document 데이터와 프로세스는 변경하지 않았다.
- Outbox DB 기록까지 구현했으며 외부 SNS/SQS 발행·Document 수신은 후속이다. 로그인 없는 데모 정책을 유지한다. 실제 영상 파일, 수강평/감정 분석, 보호자 동의 변경도 후속 범위다. 이번 변경은 검증 후 로컬 커밋하며 push/PR/운영 배포는 하지 않는다.

## 2026-12-16 Document 오목이 내부 API·실제 색인 검증

- 공유 Zod(`6b7b76f`), 별도 내부 리스너, 문서 목록/색인 본문/readable 및 기존 Omoki check-many 호환 API를 구현했다. [ADR](adr/ADR-20261216-document-internal-rag.md), [작업자 실행·연결 안내](../../../apps/document/INTERNAL_API.md).
- indexer/rag별 별도 키, 공개 라우트 비등록, SELECT 전용 DB 계정, 서명 커서·필터·배치 제한을 적용했다. Identity의 현재 활성 여부/역할/부서를 조회하고 기존 Document 권한 정책을 공유한다. 거부 문서에는 해시·버전을 반환하지 않는다.
- 공유 계약 38개, Document 16개 테스트와 두 패키지 타입·린트·포맷·빌드 통과. 격리 MySQL/실제 Identity·Document HTTP에서 문서 회귀와 역할 위조·타 부서·관리자·부서 변경·비활성화·Identity 장애·내부 키 범위를 검증했다.
- 실제 API로 만든 문서를 기존 오목이 source/indexer/chunker와 실제 Qdrant v1.15.4로 색인·조회하고 B0 권한/해시 일치를 확인했다. 본문 수정 후 버전/해시 갱신, 삭제 후 청크 제거도 통과했다. 결정적 테스트 임베딩을 사용했으며 외부 모델 호출·검색 품질·LLM 답변 테스트는 하지 않았다. 기존 로컬 데이터와 서버는 유지했다.
- Outbox 외부 발행/자동 증분, 검색 metadata/by-titles 및 Identity 어댑터, 운영 서비스 인증·배포는 남아 있다. 내부 서버는 기존 런처에 자동 추가하지 않았으며 별도 start:internal로 실행한다. 이번 변경은 로컬 커밋으로 남기며 push/PR/운영 배포는 하지 않는다.

## 2026-12-16 LMS 학습자 선택·수강 현황 연결

- 공유 계약 `8c69592`, 학습자/수강 조회 API `39965e6`, 프론트 연결 `1e74a55` 순서로 커밋했다. [ADR](adr/ADR-20261216-lms-learners.md).
- GET `/v1/learners`, `/v1/learners/:user_id`, `/v1/learners/:user_id/enrollments`와 migration 002를 추가했다. 공개 프로필은 보호자 이메일을 마스킹하고 동의 원본은 DB에 유지한다. 없는 학습자 404와 유효 학습자의 빈 수강 목록을 구분한다.
- 학습자 5명을 시드하고 학습자 1의 기존 시연 수강 3건·완료 수업 4건을 DB에 옮겼다. 나머지 학습자는 수강 없음이다. 재시드는 기존 학습자·동의·수강을 보존한다. 진도는 영상·퀴즈 완료 비율의 정수 내림이며 기존 completed_at은 콘텐츠 추가 후에도 완강을 유지한다.
- 공통 헤더 선택기, 목록의 이어서 학습, 내 학습, 상세 수강 현황을 연결했다. 선택 ID는 새로고침/다른 탭에 유지되고 없는 저장 ID는 첫 유효 학습자로 복구한다. 선택 변경 시 이전 요청을 취소하고 이전 학습자의 결과를 숨긴다. 로딩·수강 없음·조회 오류와 재시도를 구분한다.
- 내 학습·상세 진도는 API 기록만 사용한다. 영상/퀴즈 미리보기의 새 완료는 학습자별 localStorage에만 저장하며 학습자 전환 시 플레이어/퀴즈를 초기화한다. 기존 공용 로컬 완료 기록은 소유자가 불명확해 이관하지 않는다. 실제 이벤트 수신·퀴즈 제출·동의 변경·Outbox는 후속 작업이다.
- 공유 계약 36개, LMS API 4개, LMS 웹 31개 테스트(총 71개), 타입·린트·포맷·빌드 통과. 격리 MySQL/HTTP에서 시드 보존, SELECT 전용 조회, 프로필 마스킹, 미동의 학습자, 학습자 분리/빈 목록/404, 16%·83% 내림, 100% 완료 후 콘텐츠 추가 시 85%+완강 유지와 기존 강좌 조회 회귀를 확인했다.
- 빌드된 Next 앱과 Chrome에서 390px/1440px 목록·상세·검색/필터, 학습자 전환/새로고침/탭 동기화, 삭제된 선택 ID 복구, 늦은 응답 격리, 수강 조회 오류 재시도, 실제 API 중단/복구를 검증했다. pageerror와 가로 넘침이 없었다. 개발 서버 HMR에 의한 재로딩 간섭을 피하도록 브라우저 검증을 next start로 바꿨다.
- 기존 로컬 LMS를 백업한 뒤 migration 002와 시드를 적용하고 웹 :3001/API :4030을 재실행했다. 로컬 Chrome에서 영상 완료 후 다른 학습자로 전환하면 재생 위치/완료 표시가 초기화되고 내 학습의 DB 진도 50%는 그대로인 것을 확인했다. 모바일 내 학습 화면도 확인했다. Identity/Document 데이터와 프로세스는 변경하지 않았다.
- 이전 LMS 카탈로그의 `94a8afb`까지는 사용자 요청으로 origin에 푸시됐다. 이번 학습자/수강 현황 커밋은 로컬이며 추가 push/PR/운영 배포는 하지 않았다.

## 2026-12-16 LMS 강좌 목록·상세 연결

- 공유 Zod 계약 `43a38c0`, 카탈로그 API·DB·시드 `82b8f43`, 프론트 연결 `bef51c8` 순서로 커밋했다. [ADR](adr/ADR-20261216-lms-catalog.md), [API 실행·검증 안내](../../../apps/lms_api/README.md).
- GET `/v1/categories`, `/v1/tracks`, `/v1/tracks/:track_id`를 신규 NestJS 서비스와 전용 LMS 스키마에 구현했다. 제목·강사·태그 검색과 과목·난이도 필터, DB 기반 수업/문항/시간 합계, 정렬된 커리큘럼을 제공한다. 공개 조회에는 인증이 없고 정답·해설·문항 본문을 반환하지 않는다.
- 기존 시연 자료에서 6강좌·12섹션·24영상·12퀴즈·60문항을 명시적 시드로 옮겼다. 중복된 시연용 문항 ID는 콘텐츠 ID와 조합해 전역 고유하게 만들었다. 시드를 다시 실행해도 기존 강좌는 보존한다. 가상 수강생 수·평점은 이관하지 않는다.
- `/courses`와 `/courses/:id`를 공유 계약 기반 조회에 연결했다. 검색/필터 URL 유지, 로딩·빈 결과·404 안내·오류 재연결, 요청 취소를 제공한다. 빠른 필터 변경으로 이전 조건이 사라지던 문제를 수정했다. 허용된 GET 경로만 전달하는 동일 출처 프록시를 사용한다.
- 공유 계약 33개, 공통 서버 6개, LMS API 2개, LMS 웹 30개 테스트 통과. 변경 패키지 타입·린트·포맷·빌드와 frozen-lockfile 설치도 통과했다. lockfile은 새 LMS 의존성만 반영했다.
- 격리 MySQL/실제 HTTP에서 migration·seed 재실행, 기존 강좌 보존, SELECT 전용 계정, 수업 합계·순서, 제목/강사/태그 검색, 과목/난이도 조합, 특수문자 리터럴 검색, 400/404, 정답 비노출, DB 고유/복합 FK 제약을 확인했다. 최종 content 필드 반영 후 API 통합 검증을 다시 통과했다.
- Chrome 390px/1440px에서 목록·필터·상세·새로고침·뒤로 가기·빈 결과·없는 강좌·실제 API 중단/재기동 후 재연결을 확인했다. 가로 넘침과 pageerror가 없었다. 로컬 목록 스크린샷과 상세 진입도 확인했다.
- 기존 소유 MySQL의 LMS 스키마에 migration/seed를 적용하고 `local-catalog.mjs`로 웹 :3001, API :4030을 실행했다. 런타임 계정에는 SELECT만 남겼으며 기존 Identity/Document 데이터와 프로세스는 유지했다. 로컬 페이지에서도 6개 강좌와 상세·학습 미리보기 진입점을 확인했다.
- 학습 미리보기/내 학습은 기존 브라우저 진도·시연 채점이다. 학습자 선택·동의·진도·영상 이벤트·실제 퀴즈 제출·수강평·Outbox/Document 연동은 아직 연결하지 않았다. 다음 후보는 학습자/수강 현황과 학습 이벤트 계약이다.
- 이전 문서 검색까지의 `a5ba21a`는 사용자 요청으로 origin에 푸시됐다. 이번 LMS 커밋은 로컬이며 push/PR/운영 배포는 하지 않았다.

## 2026-12-16 문서 검색 연결

- 기능·통합 검증을 `65edfbc`로 커밋했다. 기존 Document GET `/v2/documents`와 공유 Zod 검색 쿼리/목록 응답을 재사용한다. 새 API·DB migration은 없다. [ADR](adr/ADR-20261216-document-search.md).
- `/search` 페이지와 데스크톱·모바일 문서 검색 메뉴를 추가했다. 인증 사용자는 샘플 대신 실제 검색 결과를 본다. 제목·본문 검색, 상태·문서 종류·즐겨찾기·정렬 및 관리자 부서 필터를 연결했다. 제목/부서/종류/상태/작성자/수정일/즐겨찾기를 표시하며 본문 요약이나 전체 결과 총건수는 임의 생성하지 않는다.
- 검색어·필터를 URL에 보존해 새로고침·뒤로 가기에서 복원한다. 20개씩 커서 조회하고 사용자·조건별 캐시와 요청 취소를 적용한다. 기존 documentListKey 아래 캐시를 두어 문서 수정/삭제/즐겨찾기 변경 시 함께 갱신한다. 빈 검색어 안내, 결과 없음, 조회 오류 재시도, 더 보기 상태를 제공한다.
- 웹 테스트 314개, 변경 파일 린트·포맷, 타입 검사 및 프로덕션 빌드 통과. 격리 HTTP/MySQL에서 제목/본문/특수문자 검색, 본문 갱신 후 검색 반영, 삭제 제외, 직원 자기 부서/관리자 확정 문서 권한, 부서·상태·종류·개인 즐겨찾기 필터, 조건/사용자가 바뀐 커서 차단, 중복 없는 20+1 페이지를 확인했다. 기존 문서·계정·프로필·알림·라이브러리 API 검증도 통과했다.
- Chrome 집중 검증(`DOCUMENT_TEST_FOCUS=search`)에서 추가 조회, 상세 이동/뒤로 가기, 본문만 일치하는 결과, 즐겨찾기·URL 새로고침 유지, 오류 후 입력 유지/재시도/빈 결과, 관리자 부서 필터를 확인했다. 직원 390px 가로 넘침과 pageerror가 없었다.
- 로컬 서버 웹 :3960, Identity :4010, Document :4020을 재실행했다. 이전 프로필까지의 `c99b66b`는 사용자 요청으로 origin에 푸시됐다. 이번 검색 커밋은 로컬이며 추가 push/PR/운영 배포는 하지 않았다.

## 2026-12-16 내 프로필 저장 연결

- 공유 Zod `3e6b15b`, Identity API·migration·통합 검증 `edac942`, 프론트 `ecadb16`으로 나눠 커밋했다. [ADR](adr/ADR-20261216-profile-v2.md).
- GET/PATCH `/v2/me/profile`에 표시 이름·연락 이메일·소개를 연결했다. 미저장 상태는 계정 이름/null/빈 소개 및 계정 생성 시각을 반환한다. 표시 이름 1~40자, 이메일 254자 이내 유효 주소 또는 null, 소개 0~160자를 검증하며 계정 ID·이름·로그인·역할 위조 필드를 거부한다.
- Identity migration 004에 user_profile을 추가했다. 프로필은 계정 관리 정보와 분리된다. 변경 시 계정 행을 잠그고 요청 필드만 병합하여 동시 부분 수정이 서로 덮어쓰지 않도록 한다. 인증·활성 계정·비밀번호 변경 의무·CSRF를 검사한다.
- `/account`와 `/account/settings`에 프로필 폼을 연결했다. 수정 필드만 PATCH, 연락 이메일 지우기, 저장 실패 시 입력 유지·재시도, 변경 취소, 조회 오류 복구를 제공한다. 계정 이름·로그인 이메일에 라벨을 추가해 표시 이름과 구분했다. 프로필과 알림 폼의 사용자별 React key 충돌도 제거했다.
- 공유 계약 29개, Identity 38개, 웹 312개 테스트와 린트·포맷·타입 검사·빌드 통과. 격리 MySQL/실제 HTTP에서 기본값·권한·CSRF·길이/이메일 검증·계정 필드 위조 차단·동시 부분 수정·이메일 null 처리·원래 계정 정보 보존을 확인했다. 기존 문서/알림/라이브러리 API 회귀 검증도 통과했다.
- Chrome 집중 검증(`DOCUMENT_TEST_FOCUS=profile`)에서 390px 저장 실패/입력 보존/재시도, 새로고침 유지, 연락 이메일 삭제, 변경 취소, 조회 실패 복구를 확인했다. 가로 넘침과 pageerror 및 두 폼의 중복 key 경고가 없었다.
- 기존 DB 백업 후 Identity migration 004를 적용하고 웹 :3960, Identity :4010, Document :4020 재실행을 확인했다. 기존 관리자와 데이터는 유지했다. 이번 커밋은 로컬이며 추가 push/PR/운영 배포는 하지 않았다.

## 2026-12-16 내 알림 설정 연결

- 다음 작업으로 기존 후속 목록의 알림 설정 변경을 구현했다. 공유 계약 `471049c`, Identity API·통합 검증 `fd17e3e`, 프론트 `534ffad`로 나눠 커밋했다. [ADR](adr/ADR-20261216-notification-preferences.md).
- GET/PUT `/v2/me/notification-preferences`는 세션 사용자만 대상으로 하며 comments/review/summary 전체 boolean을 검증한다. 기존 기본값 true/true/false와 notification_preference 테이블을 사용한다. 새 migration은 없다. 공통 guard의 로그인/계정 상태/비밀번호 변경 의무/CSRF와 PUT CORS를 적용했다.
- `/account/settings`에서 알림 조회·변경·명시적 저장·취소를 연결했다. 조회 오류 후 재시도, 저장 실패 시 선택 유지, 중복 제출 차단, 사용자별 캐시를 제공한다. 설정은 앞으로 생성되는 알림에 적용하며 기존 알림은 보존한다. 보고서 알림 설정은 저장하되 보고서 생성 기능 자체를 추가하지는 않았다.
- 공유 계약 27개, Identity 38개, 웹 312개 테스트 통과. 린트·포맷·타입 검사·빌드 통과. 격리 HTTP/MySQL에서 기본값, 세션 소유자 분리, CSRF/입력 위조 차단, PUT CORS, 저장 유지와 Document 댓글·검토 알림의 수신 제외/재개를 확인했다. 기존 문서·라이브러리·검토·댓글 API 회귀 검증도 통과했다.
- Chrome 집중 검증(`DOCUMENT_TEST_FOCUS=preferences`)에서 390px 화면의 저장 실패/입력 유지/재시도, 새로고침 유지, 변경 취소, 조회 실패/재조회 복구, 가로 넘침 없음과 pageerror 없음을 확인했다. 첫 테스트용 MySQL 시작은 시간 초과로 정리됐고, 나머지 검사 종료 후 재실행은 통과했다.
- 로컬 백업 및 기존 migration 확인 후 웹 :3960, Identity :4010, Document :4020 재실행을 확인했다. 기존 관리자와 데이터는 보존했다.
- 이전 라이브러리까지의 `e8f445a`는 사용자 요청으로 origin에 푸시됐다(이전 날짜 기록의 미푸시 상태 이후 진행). 이번 알림 설정 커밋은 로컬에 있으며 PR은 아직 없다. 다음 후보는 내 프로필 저장 연결이다.

## 2026-12-15 문서 템플릿·블록 라이브러리 연결

- 공유 Zod `70fe4a7`, 백엔드 `764ce63`, 프론트 `af88282` 순서로 커밋했다. 공개 계약 문서는 변경하지 않았다. [ADR](adr/ADR-20261215-document-library.md).
- 라이브러리 목록·상세·생성·수정·삭제, 사용자별 즐겨찾기·최근 사용 API를 구현했다. 공통+내 부서+본인 개인 범위를 적용하고, 기본 양식은 수정/삭제를 막는다. 비기본 항목은 작성자만 수정/삭제하며 버전 충돌을 검사한다. 삭제 후에도 이미 만든 문서 본문은 보존한다.
- migration 004는 기존 v2 skeleton을 확장하고, 005는 교육 템플릿 12개·블록 11개를 등록한다. 생성기는 기존 educationSeed.ts에서 공유 계약 검증을 거쳐 SQL 스냅샷을 만든다. 적용된 migration은 재생성하지 않는다.
- 인증된 부서 라이브러리 화면과 새 문서 모달을 실제 API에 연결했다. 문서 생성은 서버 템플릿 본문을 복사하고 template_id를 저장한다. 편집 화면에서는 라이브러리 블록을 커서 위치에 넣고 문서 저장으로 반영한다. 반복 삽입 시 에디터 ID를 새로 부여하도록 복사한다.
- 에디터의 표 블록에 포함되는 선택적 undefined 속성을 HTTP JSON 형태로 정리한 후 공유 본문 검증을 적용한다. educationMetric을 현재 에디터가 지원하는 허용 블록에 추가했다. 실패 시 입력 유지, 재시도, 즐겨찾기·최근 사용 필터를 제공하며 편집 창을 닫으면 최신 상세를 다시 확인한다.
- 검증: 공유 계약 26개, Document 14개, 웹 312개 테스트 통과. 변경 앱 린트·타입 검사·포맷 및 빌드 통과. 격리 MySQL/Identity/Document HTTP에서 권한·CSRF·버전 충돌·개인 즐겨찾기 분리·최근 사용·템플릿 복사·삭제 후 본문 보존을 확인했고 기존 문서/검토/댓글/알림 검증도 통과했다.
- Chrome 집중 검증(`DOCUMENT_TEST_FOCUS=library`)에서 생성 실패 응답 후 입력 유지·재시도, 수정, 즐겨찾기 유지, 템플릿으로 문서 생성, 블록 삽입 후 PATCH 200/저장 본문/새로고침 유지, 삭제, 390px 가로 넘침 없음과 pageerror 없음을 확인했다. 개발 서버 초기 컴파일 지연에 맞춰 집중 시나리오의 이동 대기를 늘렸다. 로그인 이미지 position 및 문서 편집 전환의 중복 key 콘솔 경고는 관찰됐으며 이번 기능 검증을 막지는 않았다.
- 기존 로컬 DB 백업 후 migration 004/005 적용 및 웹 :3960, Identity :4010, Document :4020 재실행을 확인했다. 기존 관리자와 v1 데이터는 보존했다. push/운영 배포는 하지 않았다.

## 2026-12-15 문서 삭제·즐겨찾기 연결

- 백엔드 `e8b1b29`, 프론트 `cacb581`으로 나눠 커밋했다. 기존 공유 Zod 응답/목록 필터와 DB 컬럼을 사용하며 새 migration은 없다.
- 삭제는 작성자 본인의 general/draft만 허용한다. 문서 잠금 안에서 현재 권한·상태를 확인하고 deleted_at/deleted_by와 version을 기록한다. 본문·댓글은 보존하며 삭제와 deleted=true Outbox 이벤트를 같은 트랜잭션에 저장한다. 삭제 후 상세/목록/검색/즐겨찾기 목록/이력/댓글/알림에서 접근을 차단한다.
- 즐겨찾기는 조회 가능한 문서에 대해 사용자별로 저장한다. 반복 PUT/DELETE는 204이며 다른 사용자의 즐겨찾기, 문서 version/updated_at/이벤트를 변경하지 않는다. PUT CORS를 추가했다.
- 상세에 즐겨찾기 토글·삭제 확인 창, 부서 보드와 관리자 확정 문서 목록에 즐겨찾기 필터를 연결했다. 실패 시 성공 상태로 표시하지 않고 재시도할 수 있다. 삭제 성공 후 상세/이력/댓글 캐시를 제거하고 목록/알림을 갱신한다.
- 검증: 웹 310개, Document 기존 14개 테스트 및 린트·포맷·타입 검사·빌드 통과. 격리 MySQL HTTP에서 CSRF/CORS·사용자 분리·반복 즐겨찾기·삭제 권한/상태 제한·내용 보존·삭제 후 접근 차단·이벤트 실패 시 롤백·삭제/검토 요청 경쟁을 확인했다. 기존 CRUD/워크플로우/댓글/조회 API 검증도 통과했다.
- Chrome에서 즐겨찾기 실패 후 재시도·저장/해제·새로고침 유지·보드/관리자 필터, 삭제 취소·503 재시도·목록 이동·삭제된 상세 접근 차단, 관리자 삭제 버튼 숨김, 390px 가로 넘침 없음과 pageerror 없음을 확인했다. 집중 검증은 `DOCUMENT_TEST_FOCUS=personal`과 `DOCUMENT_TEST_PLAYWRIGHT_MODULE`로 실행한다.
- 로컬 웹 :3960, Identity :4010, Document :4020을 재실행했다. 기존 관리자와 DB 데이터는 보존했으며 push/운영 배포는 하지 않았다. 복구·영구 삭제와 Outbox 외부 발행은 후속 범위다. [ADR](adr/ADR-20261215-document-delete-star.md).

## 2026-12-15 댓글 작성·수정·삭제·답글 연결

- 공유 Zod 계약을 `3bee4d2`로 커밋했다. 본문 trim/1~4000자와 parent_id를 검증하고 작성자·역할·종류 위조를 차단한다. 삭제 자리표시를 위한 deleted 응답을 추가했다.
- 같은 부서 직원·팀장은 댓글을 작성하고 본인 댓글만 수정·삭제한다. 관리자는 읽기만 한다. 문서 작성자만 최상위 댓글에 활성 답글 하나를 남길 수 있다. 문서 잠금으로 동시 답글 생성·삭제·상태 변경을 직렬화한다.
- 댓글과 수신 알림은 같은 트랜잭션으로 저장하며 활성 상태·부서·comments 설정과 수신자 중복을 처리한다. BIGINT 생성 ID를 문자열로 읽어 정밀도를 보존한다. 댓글 변경은 문서 version을 바꾸지 않는다.
- deleted_at migration을 추가했다. 원댓글 삭제 시 본문을 안내문으로 치환하고 활성 답글이 있을 때만 삭제 자리표시를 노출한다. 답글을 함께 지우지 않는다. 반려 댓글은 삭제할 수 없으며 본인 수정은 원래 반려 결정·이력을 바꾸지 않는다.
- 화면에 새 댓글·본인 수정/삭제·작성자 답글 폼과 삭제 확인 창을 연결했다. 실패 시 입력 유지, 중복 제출 방지, 댓글/알림 캐시 갱신, 원댓글 링크를 제공한다.
- 검증: 공유 계약 23개, Document 기존 14개, 웹 309개 테스트 통과. 린트·타입 검사·빌드 통과. 격리 MySQL HTTP에서 권한/CSRF/입력 제한, 큰 ID, 동시 답글 1건 성공·1건 REPLY_LIMIT, 중첩/다른 문서 답글 차단, 삭제 자리표시·반려 댓글 보호, 알림 실패 시 댓글 롤백을 확인했다.
- Chrome에서 저장 실패 후 입력 유지, 댓글 작성·수정, 작성자 답글, 원댓글 삭제 후 답글 보존, 답글 삭제 후 자리표시 제거, 390px 가로 넘침 없음을 확인했다. textarea 라벨을 명시적 htmlFor/id로 연결해 입력 후에도 안정적으로 식별하도록 보완했다. 기존 검토·알림 조회 브라우저 시나리오도 통과했다.
- 통합 스크립트는 본래 실패와 컨테이너 정리 실패를 구분한다. 브라우저 이동은 DOM 준비를 기준으로 기다린다. 전체 API 검증과 댓글 브라우저만 실행하려면 `DOCUMENT_TEST_FOCUS=comments`와 `DOCUMENT_TEST_PLAYWRIGHT_MODULE`을 지정한다. 일반 실행은 기존 브라우저 시나리오와 댓글을 함께 실행한다.
- 백엔드 `bdc6d78`, 프론트 `607e66e`으로 커밋했다. 로컬 DB 백업 후 댓글 삭제 migration을 적용하고 웹 :3960, Identity :4010, Document :4020을 재실행했다. 기존 관리자/문서 데이터는 보존했으며 push/운영 배포는 하지 않았다.
- 설계 및 삭제/답글 정책: [ADR](adr/ADR-20261215-document-comment-mutations.md). 운영 배포와 내부 mTLS/Outbox 외부 발행은 후속 범위다.

## 2026-12-15 문서 상태 이력·댓글·알림 조회 연결

- 공유 Zod 계약 `2c18850`, 조회/읽음 API `5af94b3`, 프론트 `ed36f0e`으로 나눠 커밋했다. 기존 테이블을 사용하며 새로운 DB migration은 없다.
- 상태 이력·댓글 GET은 현재 문서 조회 권한을 검사한다. 알림 GET과 개별/전체 읽음 POST는 수신자 본인과 현재 문서 권한을 함께 검사한다. 권한 없는 문서와 삭제 문서의 제목은 목록·unread_count에서 모두 제외하며 읽음 요청은 404로 처리한다. 변경 요청은 CSRF를 검사한다.
- 목록은 최근 ID부터 커서로 조회하며 기본 20·최대 100개다. 커서는 사용자·목록 종류·문서·미읽음 필터에 묶인다. BIGINT 댓글/답글/알림 ID를 문자열로 전달해 정밀도 손실을 방지한다.
- 문서 상세에 상태 이력과 댓글/반려 사유/답글·수정 표시 및 더 보기를 연결했다. 상태 변경 시 관련 캐시를 갱신한다. 알림 페이지와 우측 패널/미읽음 배지는 실제 수신 목록의 같은 사용자별 캐시를 사용한다. 개별/전체 읽음 저장, 미읽음 필터, 오류 후 재조회 및 30초 갱신을 제공한다.
- 검증: 공유 계약 22개, Document 기존 14개, 웹 기존 305개와 새 조회 API 테스트 3개 통과. 린트·포맷·타입 검사·백엔드/웹 빌드 통과. 격리 MySQL의 실제 HTTP에서 문서/수신자 권한, 커서 문맥 분리, 큰 정수 댓글/부모 ID, 읽음 멱등성·CSRF·숨겨진 알림 제외를 확인했다. 기존 CRUD/워크플로우/롤백 검증도 통과했다.
- Chrome에서 이력 4건, 댓글 20건→더 보기 22건, 390px 가로 넘침 없음, 알림 개별/전체 읽음 및 새로고침 유지, 미읽음 필터, 우측 패널의 실제 알림·카운트 동기화, 503 오류 후 재조회 복구를 확인했다. pageerror 없음.
- 로컬 웹 :3960, Identity :4010, Document :4020을 재실행했다. 데이터와 기존 관리자 계정은 유지했다. push/운영 배포는 하지 않았다.
- 댓글 작성·수정·삭제, 알림 설정 변경, 운영 내부 mTLS 및 Outbox 외부 발행은 후속 범위다. [ADR](adr/ADR-20261215-document-feeds.md).

## 2026-12-15 문서 검토 요청·승인·반려 연결

- 공유 Zod 계약 `31a45fc`, 백엔드 `9cdf4b8`, 프론트 `ac7c712`으로 나눠 커밋했다. 직원·팀장의 검토 요청과 같은 부서 팀장의 승인·반려를 연결했다. 팀장은 본인 문서도 승인할 수 있다. 관리자·다른 부서·허용되지 않은 상태는 서버에서 차단한다.
- 문서 상태·version·승인자/시각·현재 반려 사유, 상태 이력, 반려 댓글, 알림 및 Outbox를 한 트랜잭션에 저장한다. 재검토 요청은 현재 반려 사유만 비우고 과거 기록은 유지한다. 알림 대상은 지정 리뷰어 또는 같은 부서 팀장, 승인·반려는 작성자/참조자이며 활성 상태·review 설정을 반영하고 중복을 제거한다.
- 화면은 서버 actions에 따라 버튼을 표시한다. 확인 모달과 1~2000자 반려 사유 입력, 중복 제출 차단, 실패 시 입력 보존, 충돌 시 최신 상태 확인을 제공한다. 성공 후 상세·목록 캐시를 갱신한다.
- 검증: 공유 계약 20개, Identity 38개, Document 기존 14개, 웹 기존 304개와 새 전환 API 테스트 1개 통과. 린트·타입 검사·빌드 통과. 격리 MySQL에서 동시 승인/반려 중 1건 성공·1건 충돌, 상태 이력/반려 댓글/알림 수, 수신 설정, 본인 문서 승인, 잘못된 상태·권한·사유·CSRF를 확인했다. Outbox 저장 오류 주입 시 모든 상태/부속 기록의 롤백을 확인했다.
- Chrome: 직원 검토 요청→팀장 반려→재검토 요청→승인→새로고침 통과. 빈 반려 사유 차단, 503 실패 후 사유 유지 및 재시도, 직원 승인 버튼 숨김, 검토 중 수정 버튼 숨김, 390px 가로 넘침 없음, pageerror 없음. 기존 문서 CRUD/수정 충돌 시나리오도 통과했다.
- 로컬 DB 백업 후 추가 migration을 적용하고 웹 :3960, Identity :4010, Document :4020을 재실행했다. 기존 관리자·문서 데이터는 유지했다. 운영 배포/push는 하지 않았다.
- 범위: 이력·반려 댓글·알림은 영속 기록까지 구현했다. 이력/댓글/알림 조회 화면과 알림 설정 변경 화면, 운영 내부 API/mTLS 연결, Outbox 외부 발행은 후속 작업이다. 개발용 부서 팀장 조회와 설계 세부는 [ADR](adr/ADR-20261215-document-workflow.md)을 참고한다.

## 2026-12-15 Document v2 일반 문서 CRUD 연결

- 공유 Zod 계약을 `78502c0`으로 커밋했다. 목록·상세·생성·수정 요청/응답, 부서·상태·정렬·페이지 커서, 본문 구조/크기/링크 및 수정 version을 검증한다.
- Document v2 API는 Identity 세션과 CSRF를 확인한다. 직원·팀장은 자기 부서 일반 문서의 draft/rejected를 작성·수정하고, 관리자는 confirmed만 조회한다. 다른 부서 문서는 404로 숨긴다. 리뷰어/참조자의 소속·활성 상태, 동시 수정 version, 본문 검색과 페이지 커서를 처리한다. 변경과 Outbox 삽입은 같은 트랜잭션이다.
- 웹 목록·상세·생성·수정을 실제 API와 연결했다. 저장 실패 시 입력 유지, 재조회, 중복 제출 방지, 수정 충돌 안내와 변경 폐기 확인을 제공한다. 인증된 화면에서는 미연결 작업을 로컬 저장 성공으로 처리하지 않는다.
- 기존 로컬 Identity/Document DB를 비공개 파일로 백업한 뒤 Document v2 migration을 적용했다. 전용 Document DB 계정은 실행 시 DML 권한만 가지며 서비스 간 DB 접근은 하지 않는다. 웹 :3960, Identity :4010, Document :4020을 실행했다. 기존 관리자와 v1 테이블은 보존했다.
- 검증: 공유 패키지 19개, Identity 38개, Document 기존 14개, 웹 기존 301개 및 새 API 연결 테스트 3개 통과. 각 앱 린트/타입 검사 및 백엔드·웹 빌드 통과. 격리 MySQL 8.4에서 실제 Identity+Document HTTP 권한/CSRF/CRUD/참조자/동시 수정/Outbox/페이지/비활성 계정/Identity 장애 검증 통과. Chrome에서 로그인→생성→수정→저장→새로고침 및 수정 충돌 시 입력 보존을 확인했다.
- 재실행: 빌드 후 `pnpm --filter @papers/document test:v2`; 브라우저 검증은 `DOCUMENT_TEST_PLAYWRIGHT_MODULE`에 설치된 Playwright 모듈 경로를 지정한다(Chrome 필요, 기존 Next 개발 서버를 먼저 종료). 테스트는 임시 컨테이너를 생성·정리하며 기존 DB를 사용하지 않는다.
- 범위 밖: 검토/승인/삭제/즐겨찾기 변경, 댓글, 라이브러리 CRUD, 정형 보고서 전용 화면/생성, 이벤트 발행기. 내부 사용자 조회 리스너는 로컬 개발용이며 운영 mTLS 연동·배포는 별도 작업이다. [ADR](adr/ADR-20261215-document-v2-crud.md).

## 2026-12-15 작업 단위 커밋 시작

- 사용자 요청에 따라 `feat/fullstack/identity-document-v2`에서 검증한 Identity v2 백엔드·공유 계약과 웹 계정/연결 오류 화면을 구분해 커밋했다. 후속 Document도 계약·API·프론트 연결 단위로 검증 후 커밋한다. 아직 push·PR은 하지 않았다.

## 2026-12-15 서버 연결 오류 화면

- 인증된 업무 화면의 단순 오류 문구/버튼을 공통 `ConnectionUnavailable` 화면으로 교체했다. 기존 오목이 이미지와 Papers 색상, 오류 제목·설명·재연결 버튼을 사용한다. 비밀번호 변경 페이지의 최초 세션 조회 실패에도 적용했다.
- 브라우저 온라인 상태를 구독하여 인터넷 단절과 서버 응답 실패를 구분한다. 최초 오프라인에서 무한 로딩 대신 안내하고, 연결 복구 시 React Query의 재조회로 원래 경로에 복귀한다. 401은 기존 로그인 이동으로 처리한다.
- 재시도 중 오류 화면을 유지하고 버튼을 잠근다. 최초 브라우저 검증에서 React Query의 error→pending 전환으로 안내가 사라지는 현상을 발견하여 명시적 재연결 상태로 수정했다. 기존 비밀번호 폼 입력/작업 오류는 인라인 처리를 유지한다.
- Chrome에서 API 연결 거부/503과 브라우저 오프라인을 주입하여 제목 포커스, 중복 요청 방지, 재실패, 자동 복구, 원래 경로 유지, 초기 비밀번호 화면 복구를 확인했다. 1440px 데스크톱·390px 모바일 화면 확인 및 가로 넘침 없음, pageerror 없음. 실제 서비스 중지나 계정 변경은 하지 않았다.
- 타입 검사·변경 파일 ESLint·프로덕션 빌드·포맷·diff 검사 통과. 브라우저 검증 재실행 스크립트: `apps/papers_web/scripts/check-connection-state.mjs` (`CONNECTION_TEST_PLAYWRIGHT_MODULE` 지정). 앱 셸이 로드된 뒤 API 연결 실패에 대한 화면이며, 웹 서버 자체가 내려가 최초 HTML을 받을 수 없는 경우의 브라우저 기본 오류 화면은 범위 밖이다.

## 2026-12-15 Docker 연결 재확인·Identity 통합 검증 완료

- Docker 엔진 조회 0.04초, 컨테이너 목록 0.06초, 기존 로컬 MySQL `SELECT 1` 약 0.4초로 정상 응답을 확인했다. 이전 연결 오류/브라우저 시간 초과의 정확한 원인은 확정하지 않았으며 Docker 전체 재시작·다른 프로젝트 컨테이너 변경은 하지 않았다.
- 검증 스크립트를 보강했다. Docker 명령 제한 시간, MySQL TCP SQL healthcheck → 호스트 `SELECT 1` → Identity → 웹 준비 상태를 단계별로 확인한다. MySQL 연결 제한 시간을 1초에서 5초로 늘리고 전체 대기 시간을 제한했다. 종료/OOM 및 호스트 연결 실패를 구분하며 execFile 오류의 자격 증명 포함 명령문을 출력하지 않는다.
- 격리 MySQL 8.4·실제 HTTP에서 전체 인증, 계정 생성/초기화 멱등성·권한·CSRF, 직원 이름 수정, 동시 수정 version 충돌, 비활성화 세션 폐기·로그인 차단, 재활성화 후 이전 세션 미복구, 관리자 본인 비활성화 보호를 통과했다.
- 실제 Chrome에서도 생성 창 fieldset 계산 테두리 0px, 직원 생성·임시 로그인·최초 변경, 초기화/응답 유실 후 재시도, 이름 수정·새로고침, 비활성화 후 세션 종료/로그인 오류, 재활성화, 로그아웃을 통과했다. 앱 pageerror 없음. API 모킹 없이 검증했다.
- 첫 HTTP 재현과 준비 절차 보강 후 전체 HTTP/Chrome 실행 모두 성공했다. 임시 컨테이너·API·웹은 종료/제거했다. 이전의 수정·비활성화 실제 DB/브라우저 검증 미완료 항목을 이번 실행으로 해소했다.
- 검증 후 로컬 웹 `localhost:3960`·Identity `localhost:4010`을 재시작했다. 기존 관리자와 v1 행 수를 보존했고 테스트 계정은 로컬 업무 DB에 넣지 않았다.
- 변경 범위는 검증 런처와 문서다. 앱 코드는 변경하지 않았다. 스크립트 문법·포맷·diff 검사 통과. 기존 단위 테스트 63개는 이번 턴에 반복하지 않았다.

## 2026-12-15 직원 계정 수정·비활성화 및 생성 창 테두리 수정

- 생성 창 fieldset의 브라우저 기본 테두리·여백을 제거했다. 기존 입력 포커스 표시는 유지한다.
- 공유 Zod `updateUserRequestSchema`와 `PATCH /v2/users/:id`를 추가했다. 이름/활성 상태와 version만 허용하며 권한·Origin/CSRF·트랜잭션 내 세션 재검사를 적용한다. 오래된 version은 409, 관리자 본인 비활성화는 409다. 비활성화와 세션 폐기를 함께 커밋한다.
- 직원 행의 계정 수정·비활성화·다시 활성화를 연결했다. 비활성화 저장 전 세션 종료/로그인 차단을 안내하며 충돌 시 기존 폼을 재저장하지 못하도록 막고 최신 목록 확인을 유도한다. 다시 활성화해도 이전 세션은 복구되지 않는다.
- 추가 DB 스키마 변경 없이 기존 마이그레이션을 재확인하고 로컬 웹 3960·Identity 4010을 재시작했다. 관리자 계정과 기존 DB 데이터를 보존했다.
- 공유/Identity/web 타입 검사, 관련 린트, 공유/Identity 빌드와 웹 프로덕션 빌드 통과. 단위 테스트 공유 16 + Identity 기존 34·신규 수정 4 + 웹 API 9 = **63개 통과**. 전체 웹 테스트·독립 리뷰는 미실행이다.
- 격리 MySQL 통합 검증은 Docker 지연 중 `PROTOCOL_CONNECTION_LOST`로 두 차례 시작에 실패했다. 신규 수정·비활성화의 실제 DB/브라우저 통합 검증은 미완료다. 별도의 API 대체 Chrome 화면 검사도 /admin/users 최초 탐색 30초 시간 초과로 실행하지 못했다. 브라우저 성공으로 보고하지 않는다.
- 상세: [직원 관리 ADR 후속](adr/ADR-20261215-identity-v2-user-administration.md). 이메일·역할·부서 변경은 미지원이다.

## 2026-12-15 관리자 직원 생성·비밀번호 초기화 연결

- `/admin/users`의 실제 로그인 경로를 Identity v2 직원 목록·생성·비밀번호 초기화에 연결했다. 생성 요청·목록·임시 비밀번호 응답을 공유 Zod로 검증하고, 폼도 같은 필드 스키마를 사용한다. 미리보기 데이터는 실제 계정으로 취급하지 않는다.
- ADMIN 인가, Origin/CSRF, UUID 멱등 키, 중복 이메일, 12자 임시 비밀번호·해시 저장, 최초 변경 플래그, 초기화 시 모든 세션 폐기를 구현했다. 같은 요청 재전송은 재실행하지 않고 `temporary_password: null`을 반환한다. 화면은 중복 제출을 막고 응답 유실 시 같은 키로 재시도하며 null 응답의 새 초기화 절차를 안내한다.
- 기존 로컬 Identity DB를 백업한 뒤 `002_idempotency.sql`을 적용하고 웹 3960·Identity 4010을 재시작했다. 기존 관리자 계정/비밀번호와 v1 행 수를 유지했고 검증용 직원은 격리 DB에만 만들었다. 재시작 가능한 로컬 HMAC 키는 자체 생성 파일 0600으로 보관한다.
- 검사: schemas/Identity/web 타입 검사, schemas/Identity 린트 및 웹 변경 파일 ESLint, schemas/Identity 빌드·웹 프로덕션 빌드 통과. 단위 테스트 schemas 15 + Identity 34 + 웹 인증/직원 API 8 = **57개 통과**. 이번에는 웹 전체 테스트를 재실행하지 않았다.
- 격리 MySQL 8.4·실제 HTTP에서 동시 생성/초기화 멱등성, 다른 내용 충돌, 중복 이메일, 직원 권한/CSRF 차단, 로그인·최초 변경·세션 폐기, 커서, 비밀번호 평문 미저장 통과. Chrome에서 직원 생성·목록 새로고침·임시 로그인·초기화·기존 세션 폐기, 성공 응답을 끊은 후 재시도 시 재실행 없음까지 통과했다. 앱 런타임 오류 없음.
- [직원 관리 ADR](adr/ADR-20261215-identity-v2-user-administration.md): 멱등 기록의 24시간은 보관 기본안이며 자동 삭제·만료 후 재실행은 미구현이다. 운영 HMAC 키 배포/회전, PATCH 계정 수정·비활성화, Document/LMS 연동은 후속이다. 운영 배포·push·PR·독립 리뷰는 수행하지 않았다.

## 2026-12-15 로컬 DB v2 마이그레이션·관리자 로그인 확인

- 사용자 요청으로 기존 로컬 `paperbird-local-mysql`(MySQL 8.4, `127.0.0.1:33071`)의 `identity` 스키마에 `001_auth.sql`을 적용했다. `department`, `app_user`, `login_session`을 추가했고 기존 `auth_rate_buckets`를 재사용했다. v1 사용자·회사·세션 행 수가 변경되지 않았음을 확인했다.
- 적용 전 DB를 OS 임시 디렉토리에 권한 0600으로 백업했다. 기존 DB 접속 계정은 변경하지 않고 `papers_identity_v2_local` 전용 계정을 만들었으며 적용 후 DDL 권한을 회수했다.
- `admin@papers.local` 관리자 시드를 생성했다. 활성 ADMIN 1명, `must_change_password=1`이다. 무작위 임시 비밀번호는 사용자 전용 로컬 파일로 전달하고 로그·저장소에 기록하지 않았다.
- 실제 Chrome 로그인 응답 200, `/change-password` 강제 이동, 새로고침 세션 유지, 로그아웃을 확인했다. 사용자 최초 변경을 위해 비밀번호는 바꾸지 않았고 검증 세션은 로그아웃했다. 브라우저 런타임 오류 없음.
- 웹 `http://localhost:3960/login`과 Identity `127.0.0.1:4010`을 실행 중이다. 재실행용 `apps/identity/scripts/local-v2-services.mjs`와 앱 README를 추가했다. 운영 DB·Document DB·배포는 변경하지 않았다.

## 2026-12-15 공유 Zod·Identity v2 인증·프론트 연결

- 사용자 요청에 따라 `packages/schemas/src/identity/v2/auth.ts`에 로그인·세션·비밀번호 변경·오류 계약을 추가했다. Identity와 Papers 웹이 같은 스키마·추론 타입을 사용한다. `contracts/` 및 하네스 원문은 수정하지 않았다.
- Identity 기본 실행을 v2 인증 모듈로 구성했다. 로그인·내 정보·로그아웃·비밀번호 변경, 12시간 고정 세션, Origin/세션 CSRF, 임시 비밀번호 제한, 비활성 계정 차단, 동시 변경 잠금, 다른 세션 폐기를 구현했다. 기존 v1은 명시적인 `IDENTITY_API_MODE=legacy`에서 실행한다.
- `migrations-v2`와 `migrate:v2`, 관리자 환경변수 시드 `seed:v2`를 추가했다. 기존 DB·운영 DB에는 적용하지 않았다. 기존 계정의 회사·스페이스 데이터를 자동 변환하지 않는다. [설계·정합 후속](adr/ADR-20261215-identity-v2-auth-contract.md), [실행 안내](../../../apps/identity/README.md).
- `/login`과 신규 `/change-password`, 업무 화면 세션 경계, 실제 역할·부서·계정 표시 및 로그아웃을 연결했다. 정상 인증 경로에서 프리뷰 역할 변경을 막고, 개인 설정의 비밀번호 변경을 실제 API로 연결했다. [웹 실행 안내](../../../apps/papers_web/README.md).
- 검사: schemas/Identity/web 타입 검사·린트 통과, 공유 패키지·server·Identity 빌드 및 웹 프로덕션 빌드 통과. 단위 테스트 schemas 12 + Identity 34 + web 298 = **344개 통과**. 변경 파일 포맷 및 diff 공백 검사 통과.
- 격리 Docker MySQL **8.4**에서 실제 HTTP 로그인·비밀번호 변경·동시 요청·세션 만료/폐기·관리자 UNIQUE·부서 제약·CSRF/Origin·rate limit 통과. 기존 개발 DB를 사용하지 않았으며 컨테이너는 종료·제거했다. 목표 MySQL 8.0의 별도 실행은 미실행이다.
- 실제 Chrome에서 로그인 오류, 임시 비밀번호 강제 이동, 변경 후 홈, 새로고침 세션 유지, 서버 신원/역할 전환 없음, 390px 가로 넘침 없음, 로그아웃 후 재접근 차단 통과. 최초 브라우저 실행은 캐시된 Playwright용 브라우저 부재로 실패해 설치된 Chrome을 사용했다. 1280px 계정 메뉴 클릭은 Next 개발 표시기 겹침으로 실패했고, 1600px 데스크톱 및 390px 비밀번호 화면으로 최종 흐름을 확인했다. 앱 `pageerror` 없음.
- 한계: Document·대시보드·직원 관리·프로필 저장의 서버 전환은 이번 범위 밖이다. 세션 경계는 화면 이동용이며 업무 API 인가를 대신하지 않는다. 초기 로그인 Origin 검증 예외의 공통 계약 정합·프록시 IP 정책은 후속이다. 운영 적용·배포·PR·push·독립 리뷰는 실행하지 않았다.

## 2026-12-15 Papers 웹 오류 화면

- `feat/fullstack/custom-error-pages`에서 `Missing`의 기본 404 화면을 유지하고 `app/error.tsx`에서 500 화면을 표시한다.
- `public/500.html`은 스타일과 그림을 포함한 단일 파일이다. 인프라의 오류 응답 설정은 변경하지 않았다.
- `apps/papers_web`에서 `node_modules/.bin/vitest run src/features/marketing/components/Missing.test.tsx` 3건 통과. 전체 검사는 실행하지 않았다.

## 2026-12-14 관리자(ADMIN) 이름, 리뷰어 규칙, 템플릿 삭제

- 브랜치 `feat/fullstack/admin-role-reviewer-template-delete`(작업 폴더 `../pb-admin`, 커밋 전).
- 팀 결정에 따라 역할 값 `CEO`를 `ADMIN`으로 바꾸고, 화면에서 역할을 뜻하는 "대표"를 "관리자"로 바꿨다(프로필 카드, 보고받은 문서 안내, 업무 노트, 초대 만료 안내). "대표 리뷰"처럼 역할과 무관한 말은 그대로다. 예전 탭에 남은 `CEO` 프리뷰 신원은 기본 신원(서비스팀 직원)으로 돌아간다. v7 회사 관리 화면(`/companies/*`)의 "대표"(회사 소유자)는 손대지 않았다.
- 리뷰어는 팀장만이라는 결정은 화면이 이미 지키고 있다(검토 요청의 리뷰어 후보가 팀장만).
- 서버 없이 쓰는 화면에서 직접 만든 템플릿에 "양식 삭제" 버튼을 붙였다. 지금까지는 서버 모드에서만 지울 수 있었다(`withoutTemplate`).
- 데이터 사전의 역할 값·이름을 맞췄다. 이어서 2026-12-14 결정표에 따라 사전의 필드 이름을 `snake_case`로 바꾸고, 오목이 대화·근거와 계정 감사 기록 엔티티를 뺐다(계약 명세는 `docs/contracts/admin-role-confirmations` 브랜치).
- 확인한 것: papers_web 테스트 53파일 289개 통과, `tsc`·`eslint` 오류 없음, 개발 서버에서 내 템플릿 삭제 버튼과 삭제 결과 확인. 미실행: `/check`, 리뷰·독립 검증.

## 2026-12-14 강좌 난이도 표기를 초급·중급·고급으로

- 브랜치 `feat/fullstack/course-level-labels`(작업 폴더 `../pb-levels`, 커밋 전). 요청에 따라 미니 LMS와 Papers 강좌 로그의 난이도 표기를 `입문·초급·중급`에서 `초급·중급·고급`으로 한 단계씩 올렸다(강좌 사이 상대 난이도는 그대로). LMS 강좌 목록 필터도 같이 바뀐다.
- 두 앱의 같은 강좌가 같은 난이도인지 확인했다. 이미 만든 과목 분석 보고서는 만든 때의 표기를 그대로 보여 준다(스키마가 문자열).
- 데이터 사전의 표시 이름을 맞췄다. 계약 명세 `contracts/specs/lms.md`와 기획서의 "입문·초급·중급 → basic·intermediate·advanced" 문장은 contracts·harness 경로라 따로 고쳐야 한다.
- 확인한 것: 실패하는 테스트를 먼저 본 뒤 lms_web 26개, course-logs 69개 통과, 두 앱 `tsc` 오류 없음(대상만), lms_web 개발 서버에서 `고급` 필터로 1개 강좌가 걸리는 것을 확인. 미실행: `/check`, 리뷰·독립 검증.

## 2026-12-14 홈·공통 셸 unslop 시험 적용

- 브랜치 `feat/fullstack/unslop-home-shell`(작업 폴더 `../pb-unslop-home`, 커밋 전). unslop 스킬을 "가벼운 수정" 모드로 써서 기존 디자인 언어(색·글꼴·레이아웃)는 그대로 두고 점검에서 나온 것만 고쳤다.
- 홈 제목 인사말 `○○님, 오늘도 반가워요!`를 `서비스팀 오늘의 업무`(대표는 `오늘의 보고`)로, 오목이 배너 문장에서 느낌표와 중복 권유를 뺐다. 배너 뒤 장식 원 두 개를 지우고 와인색 그림자를 중립 그림자로 바꿨다.
- 부서 업무 현황의 날짜를 목록과 같은 `MM.DD`로 맞추고, 개발자용 안내(`Document 서비스 연결 후`)를 사용자 문장으로 바꿨다. 모바일에서 단어 중간 줄바꿈을 막고(`break-keep`), 메뉴 버튼 아이콘과 글자 사이 간격을 넣었다.
- 이어서 전체 페이지에 같은 방식을 적용했다.
  - 한국어 화면의 영문 대문자 라벨(`MY WORKSPACE`, `PAPERS / PEOPLE`, `PAPERS / LEGAL`, `CONTENTS`, 보고서 문서의 `LAB TEAM / …`·`SERVICE TEAM / …`, 템플릿 탭 `All`·`My Templates`)을 한국어로 바꾸고 넓은 자간을 없앴다.
  - 날짜 표기를 `YYYY.MM.DD`로 통일했다(`lib/utils`의 `formatDay`, 알림·보고받은 문서·문서 뷰어·AI LAB 보고서·대표 홈).
  - 로그인 제목 `만나서 반가워요` → `로그인`, 오목이·빈 상태 문구의 느낌표를 뺐다. 비밀번호 찾기 안내를 기획서(관리자가 초기화)에 맞췄다.
  - 화면에 보이던 개발자 말투(`서버 연동 후`, `분석 서비스 연결 후`)를 사용자 문장으로 바꿨다.
  - 상태 패널의 와인색 그림자를 중립 그림자로, shadcn 버튼·스위치의 `transition-all`을 필요한 속성만으로 바꿨다.
- 확인한 것: 바뀐 기능 영역 테스트 35파일 221개 통과, 타입 검사 오류 없음(대상만), 개발 서버(3100)에서 주요 페이지 18개를 1440 폭으로 다시 찍어 확인. 미실행: `/check`, 리뷰·독립 검증.

## 2026-12-14 main 전체 검사 후 린트·포맷 수정

- `fix/fullstack/lint-format-check`: 이전 보고서 호환성 테스트에서 미사용 `_outline` 변수를 만들지 않고, 복사한 강좌 객체의 선택 필드 `outline`을 삭제한다. 테스트의 입력·검증 목적은 유지한다.
- Identity·Document README의 중복 빈 줄만 Prettier 형식에 맞췄다. 애플리케이션 동작·의존성·lockfile 변경 없음.
- Node 26.13.1, pnpm 10.33.2로 전체 6개 패키지의 build·test·format·lint·typecheck를 실행했다. 최종 결과는 전부 종료 코드 0이며 테스트는 75개 파일·352개 통과다.
- 새 작업 폴더의 첫 의존성 설치에서 Node 20이 사용되어 Rolldown·Oxlint 네이티브 모듈이 누락됐다. 설치 환경을 Node 26으로 맞추고 복구한 뒤, 실패했던 전체 test·lint를 재실행해 통과했다. 검사 설정이나 lockfile은 바꾸지 않았다.
- 별도 작업 폴더 빌드에서는 기존 main 폴더의 상위 `pnpm-workspace.yaml` 경고가 발생하지 않았다. 원래 폴더의 상위 환경 설정은 수정하지 않았다.
- 미실행: 실제 DB·API 통합 테스트, 코드 리뷰·독립 검증. README만 있는 LMS API·AI Lab·오목이는 검사 명령 미정의.

## 2026-12-14 캘린더 공개 범위를 캘린더 종류로 고정, 테마 변경 제거

- 브랜치 `feat/fullstack/calendar-visibility-no-theme`(작업 폴더 `../pb-cal-theme`).
- 캘린더: 일정마다 고르던 "공개 범위(나만 보기·캘린더 구성원)"를 없앴다. 공개 범위는 캘린더 종류가 정한다. 팀 캘린더(`scope: team`)는 팀원 모두, 개인 캘린더(`scope: personal`)는 본인만 본다. 일정 대화상자의 캘린더 선택 아래에 "팀원 모두 볼 수 있어요 / 나만 볼 수 있어요"를 보여 준다. 캘린더 목록에 팀 공유·나만 보기 표시를 붙였다. 새 캘린더는 만들 때만 범위를 고르고, 만든 뒤에는 바꿀 수 없다.
- 기본 캘린더 이름을 "팀 일정"·"개인 일정"으로, 일정 유형 "팀 일정"을 "일반 일정"으로 바꿨다(캘린더 이름과 겹쳐 공개 범위로 오해했다. 코드 키는 `team` 그대로). 저장 키를 `v9-local-calendars`로 바꿔 이전 모양(`shared`)은 읽지 않는다. 새 일정 기본 캘린더는 개인(`// DEFAULT:`).
- 테마 변경: 오른쪽 레일의 테마 변경 버튼과 "준비 중이에요" 토스트, 토스트 스타일을 지웠다. `@custom-variant dark`는 shadcn `dark:` 클래스가 OS 설정으로 켜지지 않게 남기고 주석으로 이유를 적었다.
- 확인한 것: 실패하는 테스트를 먼저 본 뒤 home 테스트 24개 통과(대상 테스트만). 개발 서버(3100) Playwright로 테마 버튼 없음, 공개 범위 선택 없음, 캘린더별 안내 문구, 캘린더 설정(기본·새 캘린더), 일정 팝오버의 "팀 일정 · 팀 공유"를 확인했다. 콘솔 오류 없음.
- 이전 세션의 대상 테스트·화면 확인 결과이며, 이번 커밋·push 과정에서는 검사를 재실행하지 않았다. 미실행: `/check`, 리뷰·독립 검증.


## 2026-12-14 AI LAB 초당 전송 횟수 슬라이더

- 브랜치 `feat/fullstack/ai-lab-request-rate`(PR #82). AI LAB 실행 설정의 가드레일 토글 아래에 "전송 횟수 (초당 n회)"와 슬라이더(1~100, 1단위)를 넣었다(기획서 v8 "초당 N개 요청" 옵션). 기본값 10회는 `// DEFAULT:`. 값은 화면 상태에만 두고, 실제 요청 제한은 평가 API가 정해지면 연결한다. 비교하기 버튼 아래 "화면 시연 모드 · 실제 모델에 요청을 전송하지 않습니다." 문구를 뺐다(사용자 요청).
- shadcn Slider(`components/ui/slider.tsx`)를 추가했다. 이미 설치된 `radix-ui` 패키지를 써서 의존성은 늘지 않았다. 화면 낭독기가 이름을 읽도록 `aria-label`·`aria-labelledby`를 손잡이에 붙이게 고쳤다.
- 확인한 것: 실패하는 테스트를 먼저 본 뒤 AI LAB 테스트 8개 통과(대상 테스트만 실행). 개발 서버(3102) Playwright로 시작값 10, 방향키 +1, End 100, Home 1, 가운데 클릭 51과 문구 갱신을 확인했다. 콘솔 오류 없음.
- 이어서: 슬라이더 아래에 10회 단위 눈금(1, 10, 20, …, 100)을 그렸다. 손잡이가 막대 양 끝에서 반 폭(8px) 안쪽에 멈추므로 눈금도 같은 안쪽 폭에 놓아 손잡이 중심과 맞췄다. 대상 테스트 10개 통과, 1440·390 폭에서 값 1·10·50·100일 때 손잡이 중심과 눈금 위치가 같음을 Playwright로 확인했다.
- 이전 세션의 대상 테스트·화면 확인 결과이며, 이번 커밋·push 과정에서는 검사를 재실행하지 않았다. 미실행: `/check`, 리뷰·독립 검증.

## 2026-12-14 강좌 섹션 구조, 바둑이 대화 탭, 강좌 로그 퀴즈 섹션별 표시

- 브랜치 `feat/fullstack/lms-sections-baduki`(작업 폴더 `../pb-lms-sections`, 아직 커밋 전). 사용자 결정: 섹션 2개 × (영상 2개 + 퀴즈 1개), 바둑이는 학습 화면 오른쪽 칸의 탭, 강좌 로그 퀴즈는 섹션별로 세로 나열.
- 미니 LMS: 영상 강좌·퀴즈 강좌 짝(2026-12-12 결정)을 없애고 강좌 6개를 섹션 구조로 바꿨다(기획서 v8 "강좌 구조" `[확정]`). 강좌마다 더미 영상 2개를 새로 넣었다. 목록의 종류 필터, 짝 강좌 카드, 퀴즈 썸네일 변형을 지웠다. 커리큘럼은 섹션별로 보여 주고, 영상·퀴즈 화면 제목 위에 섹션 이름을 붙였다.
- 바둑이: 학습 화면 오른쪽 칸을 "커리큘럼 | 바둑이" 탭으로 바꿨다. 이름은 `lib/assistant.ts`의 `ASSISTANT_NAME`. 모델 API가 정해지기 전까지 지금 보는 수업 정보로 정해진 문장을 돌려주는 연습용 답변이다(`// DEFAULT:`). 퀴즈에서는 정답 대신 같은 섹션의 영상을 권한다. 대화는 화면 상태에만 두고 저장하지 않는다. 바둑이 일러스트(`public/mascots/badugi.png`)가 없어 강아지 아이콘으로 대신한다.
- Papers 강좌 로그: 데이터를 `sections`(영상 2 + 퀴즈 1) 구조로 바꾸고 `quizCourse`를 없앴다. 단계별 남은 학생이 학습 순서(1강 → 2강 → 퀴즈 1 → 3강 → 4강 → 퀴즈 2 → 완강)를 따른다. 새 영상의 숫자는 단계 인원이 늘지 않고 기존 완강 수·인사이트가 유지되게 정했다. 퀴즈 영역은 섹션마다 영상 90% 시청률 → 퀴즈 제출 흐름과 문항별 정답률을 보여 준다. 리포트 스냅샷의 `quizCourseTitle`을 `outline`(섹션·영상·퀴즈 수, 선택 필드)으로 바꿨다. 이전에 만든 문서도 그대로 읽힌다.
- 같은 날 별도 브랜치 `fix/fullstack/course-log-scroll`(작업 폴더 `../pb-course-log-scroll`): 강좌 로그 상세에서 페이지 전체 스크롤바가 생기던 문제를 고쳤다. 후기 목록(스크롤 영역)이 `position`이 없어 안쪽 `sr-only`(absolute)가 밖으로 빠져 문서 높이를 늘렸다(900px 화면에서 3124px). 목록에 `relative`를 줬다. 바둑이 대화 목록에도 같은 처리를 했다.
- 확인한 것: 실패하는 테스트를 먼저 본 뒤 lms_web 테스트 24개, Papers 강좌 로그 테스트 68개 통과(대상 테스트만 실행). 개발 서버(lms_web 3201, papers_web 3100·3101) Playwright로 강좌 상세 커리큘럼, 영상·퀴즈 화면 바둑이 탭(요약·다음 수업·정답 요청, 수업을 옮겨도 대화 유지), 390px 가로 넘침 없음, 강좌 목록, 강좌 로그 학습 흐름·퀴즈 섹션, 리포트 문서 머리글, 페이지 스크롤 높이(3124 → 900)를 확인했다. 콘솔 오류 없음.
- 미실행: `/check`(format·lint·typecheck·build 포함 전체 검사), 리뷰·독립 검증.
- 후속: contracts 명세 초안(#78) `lms.md`의 "완강 = 영상 강좌는 영상 전부, 퀴즈 강좌는 퀴즈 전부" 문장은 섹션 구조에 맞춰 고쳐야 한다. DB 스키마의 `track.paired_track_id`는 화면에서 더 쓰지 않는다(인프라 담당에게 공유).

## 2026-12-14 계약 명세와 데이터 사전 최종 정리

- 데이터 사전을 계약 명세의 이름·enum·이벤트 8종·계산 기준에 맞췄다. 완강은 강좌 진도 90% 이상, 캘린더 공개 범위는 팀·개인 종류 기준이다.
- 작업 순서는 화면 → 명세 → DB 스키마이며, 기존 DB 초안은 참고다. 제안·설계 필요 항목을 확정하지 않는다.
- 인계 후 메일 동시 소비·발송 결과 불명 복구를 미정 항목에 추가했다. 계약 변경은 별도 `docs/contracts/common-rules` 작업 폴더에서 관리한다.
- 기존 데이터 사전 PR #76에 반영하는 변경이다. 계약 명세는 PR #78에서 함께 검토한다. 코드 검사·리뷰·독립 검증은 실행하지 않았다.

## 2026-12-13 AI LAB 보고서 다시 그리기 (Recharts)

- 브랜치 `feat/fullstack/lab-report-recharts`(#74 위). AI LAB 모델 평가 보고서 문서를 강좌 리포트와 같은 문서 계열로 다시 만들었다. 요약 4칸·앞선 지표 수, 핵심 지표 6개 지표별 막대(단위가 달라 한 차트에 섞지 않음)와 표, 교과별 정확도·설명 품질 점 그래프, 위험 유형별 거절률 점 그래프와 정상 질문 오거절률, 첫 글자 → 포화 시 응답 시간 아령 차트. 단일 모델은 막대 대신 숫자 칸.
- 모델 A·B·C 색을 파랑·주황·청록(`#4a6fd1`·`#d0661f`·`#1f9a78`)으로 바꿨다. 기존 파랑·보라는 dataviz 검사기에서 색각 이상 구별(ΔE 0.2)에 실패했다. AI LAB 화면 모델 카드도 같은 색을 쓴다.
- 툴팁 상자를 `components/common/ChartTip.tsx`로 옮겨 강좌 로그 차트와 같이 쓴다.
- 확인한 것: 차트 데이터 함수 테스트 8개(`reportView.test.ts`)는 먼저 실패를 본 뒤 통과했다. 개발 서버(3000)에서 AI LAB 비교 → 보고서 작성 → 문서 화면을 1440·900·390px로 캡처 확인(콘솔 오류 없음, 390px 가로 넘침 없음). 단일 모델 화면은 저장된 비교 보고서를 모델 하나로 줄여 확인했다.
- 미실행: 타입 검사·lint·전체 테스트·build, 리뷰·독립 검증.

## 2026-12-13 서비스별 DB 스키마 확정

- 프론트 화면(`apps/papers_web`, `apps/lms_web`)과 사용자 결정을 기준으로 서비스별 DB 스키마를 정했다: [DB 스키마](../../../docs/product/db-schema-v8.md). 기존 `apps/identity`·`apps/document` 마이그레이션은 참고하지 않았다. [데이터 사전 초안](design/2026-12-13-data-dictionary.md)의 함께 정할 항목 중 학습 로그 확장, 강의평 규칙, 강좌 사본 방식은 이 문서로 정리됐다.
- 같은 작업에서 [기획서 v8](../../../docs/product/Papers_기획서_v8.md), [SPEC](../../../docs/SPEC.md), [인프라 아키텍처 v8](../../infra/docs/architecture-v8.md)을 고쳤다(사용자 허가로 harness 경로를 한 PR에서 직접 수정, 커밋은 트랙별로 나눔): 4단계 칸반, LMS 메시지 4종과 상세 큐 분리, `lms_course` 보고서 초안, 수강평 감정 분석(`lms_api`·외부 LLM), AI Lab 사용자별 최근 실행 1건·범위별 보고서 최대 4건·보고서 데이터에는 대표 응답만.
- 아래 PR #75 기록의 "보고서 문장 생성은 오목이", "임베딩·가드레일 외 AI는 자체 서빙 vLLM"은 현재 기준이 아니다. 보고서 문장은 LLM 게이트웨이 `papers-report-generator`, 수강평 감정 분석은 외부 LLM API다.
- 화면 후속 작업: 난이도 표기 `basic`·`intermediate`·`advanced`, 리포트 데이터 `instructor`·`level` 정리, 학습자 학년 하드코딩, 미리보기 창을 Document 초안 API로 전환.
- 미실행: 검사·리뷰·독립 검증(문서 변경). DB 스키마는 되돌리기 어려운 변경이라 마이그레이션 구현 전에 팀장 확인이 필요하다.

## 2026-12-13 SPEC 정리와 데이터 사전 초안

- PR #75(`docs/harness/spec-chart-and-ai-serving`, 팀장 승인 필요): SPEC·기획서에 Recharts 차트 스택, 대시보드 보고서 문장 생성은 오목이, 임베딩·가드레일 외 AI는 자체 서빙 vLLM, `lms_course` 제목 `과목 분석 리포트 — ○○ (YYYY.MM.DD)`를 반영했다. 가드레일 문장은 바꾸지 않았다(보안 담당 결정).
- PR #76(`docs/fullstack/data-dictionary`): [데이터 사전 초안](design/2026-12-13-data-dictionary.md) `[설계 필요]`. DB 스키마는 인프라 담당, API·이벤트 명세는 풀스택이 맡기로 해서 이름·ID·enum·이벤트 후보를 먼저 맞추는 문서다. 함께 정할 것 9개(학습 로그 확장, 강의평 규칙, 강좌 사본 방식, 시드 강좌 수, Cognito 등).
- 다음: 데이터 사전 합의 → `contracts/` 공통 규칙 → Identity → LMS → Document → AI Lab·오목이 순서로 계약 PR. 이 기록은 STATUS 충돌을 피하려고 이 브랜치에 함께 적는다.
- 미실행: 리뷰·독립 검증(문서 변경).

## 2026-12-12 강좌 로그(과목 분석 대시보드) 화면 — 더미 데이터

- [과목 분석 대시보드 설계 메모](design/2026-12-11-course-analysis-dashboard.md) `[설계 필요]`를 쓰고, 그 4장 화면 구성대로 서비스팀 **로그 > 강좌 로그**를 만들었다. 브랜치 `feat/fullstack/course-analysis-dashboard`는 PR #49 브랜치(`feat/fullstack/right-tool-panel`) 위에서 갈라졌다.
  - 목록 `/departments/service/learning-logs/courses`: 요약 지표, 먼저 확인할 과목 3개, 과목 표(분류·검색·정렬, 완강률 막대에 비교 기준선)
  - 상세 `/departments/service/learning-logs/courses/[courseId]`: 고정 이동 메뉴, 요약 지표, 개선 포인트(증상·근거·원인 가설·개선 제안·확신도, 개선 기록에 추가), 학습 흐름(단계별 남은 학생·영상 시청 곡선), 퀴즈(문항 정답률·보기별 선택 비율·개념 영상 구간 이동), 후기(항목별 긍·부정, 표현 상위 3개, 별점 영향×만족도, 후기 목록), 개선 기록
  - 분석 리포트 미리보기 대화상자. 문서 저장은 문서 종류 결정(메모 결정 필요 ④) 전까지 막아 두었다.
- 숫자는 `features/course-logs/utils/analysis.ts`가 계산하고, 신호 기준값(`thresholds`)과 문장 템플릿은 `// DEFAULT:`다. LLM은 쓰지 않는다. 더미 데이터는 미니 LMS 강좌 6개와 같은 이름·강사·퀴즈 문항이며 과목마다 다른 문제(설명 속도·영상 길이·음질·오개념)를 심었다. 영어 과목은 신호가 없는 상태를 보여 준다.
- 권한: 서비스팀 직원·팀장만 연다(프리뷰 신원 기준). 관리자·LAB팀은 권한 없음 화면.
- 확인한 것: 분석 로직 테스트 14개는 먼저 실패를 본 뒤 통과했다. 데이터 검사 19개(단계 수 감소, 문항 응답 수 = 제출 수, 표현이 원문에 있음, 과목별 의도한 인사이트)를 더해 33개 통과. 타입 검사 통과. 개발 서버(3000) Playwright로 목록·상세 1440, 모바일 390, 신호 없는 과목, 개선 기록 추가, 개념 링크 → 영상 탭 전환, 이동 메뉴 강조 5개, 리포트 미리보기, 관리자·LAB팀 차단을 확인했다.
- 후속 디자인 수정: 이동 메뉴를 메인 영역 맨 위에 붙였다. 요약 카드는 큰 숫자·아이콘·보조 그래프를 붙였다(소수점까지 채우는 별점, 별점 분포, 완강률 게이지, 완강·긍부정 비율 막대). 별점 영향 × 만족도는 작은 글자·점과 둥근 사분면 타일, 우선 개선 설명, 범례로 다시 그렸다. 후기 영역의 간격·표현 카드·후기 카드를 정리했다. 차트는 계속 SVG로 직접 그린다(shadcn 차트는 Recharts 도입이 필요해 ADR·팀장 승인 대상).
- 2차 수정: 요약 카드를 한 줄 지표 띠로 줄이고 영역 설명 문구를 걷어냈다. 대시보드 데이터를 영상 강좌 + 짝 퀴즈 강좌 구조로 바꿨다(단계별 이탈은 영상만, 퀴즈는 짝 퀴즈 강좌). 테스트 34개 통과, 타입 검사 통과.
- 미니 LMS(`feat/fullstack/mini-lms`, 작업 폴더 `../pb-mini-lms`): 영상 강좌 6개와 퀴즈 강좌 6개로 나눴다(`kind`, 짝 `related`). 목록에 종류 필터, 상세에 짝 강좌 카드, 퀴즈 강좌는 문제 세트로 보여 준다. 테스트 15개 통과, 타입 검사 통과, 3001 캡처 확인. 아직 커밋하지 않았다.
- [ADR-20261212 shadcn chart(Recharts)](adr/ADR-20261212-shadcn-chart-recharts.md) 승인(2026-12-12). `recharts` 3.11.3·`react-is` 19.3.0 정확 버전 설치(lockfile은 papers_web 범위만 변경), `components/ui/chart.tsx`(shadcn 레지스트리), `--chart-1~5` 토큰. 강좌 로그 차트 4종(단계별 남은 학생, 시청 곡선, 항목별 반응, 별점 영향×만족도)을 Recharts로 바꿨다.
- 과목 분석 리포트 문서 생성: 미리보기(문서와 같은 화면) → "문서로 만들기" → `lms_course` 정형 문서로 칸반 확정 열에 저장, 수정 불가. 숫자 스냅샷(`courseReport`)을 저장하고 문서 뷰어·관리자 보고 화면이 같은 차트로 다시 그린다. 스냅샷·문서 생성 테스트 9개 추가, 관련 기능 테스트 96개와 타입 검사 통과.
- 2026-12-13 확인: 개발 서버(3000) Playwright로 Recharts 차트 4종, 리포트 미리보기 → 문서로 만들기 → 문서 화면(확정·수정 불가) → 칸반 확정 열 등록까지 확인했다(콘솔 오류 없음). 화면을 보며 항목별 반응의 부정 숫자 위치와 되감기 막대 높이 기준(최소 25%)을 고쳤다.
- 검사(사용자 요청으로 실행): papers_web format·lint·typecheck·test(49파일 241개) 통과, lms_web format·lint·typecheck·test(15개) 통과. lint를 통과시키려고 기존 문제 2건을 고쳤다(`ExecutiveHome` 렌더 중 `Date.now()` → 화면을 연 시각, `CompanyBoard` 안 쓰는 `Button` import). 미실행: `next build`(ADR의 번들 크기 전후 비교 포함), 리뷰·독립 검증.
- 미실행: 전체 `/check`(lint·build 포함), 변경 전후 화면 대조, 리뷰·독립 검증.
- 결정 대기(메모 5장): 후기 분석을 ABSA 대신 LLM으로 할지, 학습 로그 이벤트 계약 확장(재생 위치·문항별 선택 답), 문항↔영상 구간 연결 관리, LLM 입력 보안 기준, 신호 기준값.
- 2026-12-13: main의 SPEC(#71)에 맞춰 리포트 문서 종류 키를 `course_report` → `lms_course`로 바꿨다. 제목 양식 `과목 분석 리포트 — {강좌} (YYYY.MM.DD)`는 유지한다(사용자 결정, SPEC·기획서 문구는 harness PR로 맞춘다).
- 별도 브랜치 `feat/fullstack/mini-lms`(2026-12-11, push 완료, PR 없음): 에듀페이퍼스 미니 LMS 화면(`apps/lms_web`)과 스택 ADR(제안, 팀장 확인 필요). 이 기록은 PR #49와 충돌을 피하려고 여기에 함께 적는다.

## 2026-12-11 로그 메뉴·홈 바로가기·문서 용지·권한 화면·직원 관리·관리자 홈

- 서비스팀 GNB의 학습 로그를 "로그" 아코디언(학생 로그·강좌 로그, `/departments/service/learning-logs/*`)으로 바꿨다. 미니 LMS 연결 전까지 준비 중 화면이다. 루트 `.gitignore`의 `logs` 규칙 때문에 경로 이름을 `learning-logs`로 정했다.
- 홈: "우리 팀 작업실"을 "바로가기"로 바꿔 오목이 배너 옆에 두고, 두 열 배치에서 배너를 240px로 고정해 높이를 맞췄다. 배너의 "외 N개" 문구를 없애고 캘린더 버튼을 문장 오른쪽에 두었다.
- 문서 작성·열람 용지를 최대 880px(A4 794px + 여백)로 가운데 정렬했다.
- 권한 없음·준비 중 화면(`StatusPanel`)을 오목이 상태 화면으로 다시 꾸미고, 문서·회사 관리·직원 관리 권한 없음에 같이 쓴다.
- 직원 관리 화면을 다시 꾸몄다. 역할 표시 이름을 직원·팀장·관리자로 바꿨다(`roleName.CEO`). 기획서 v8은 "대표 = 관리자(같은 역할)"이지만 표시 이름은 "대표"로 적혀 있어, 기획서 표기 정리는 팀장 확인이 필요하다.
- 관리자 홈을 직원 홈과 같은 배치로 다시 만들었다(보고 현황, 최근 보고, AI 평가 표, 부서별 도착, 보고 구성 비율 막대).
- 별도 브랜치: `docs/fullstack/first-screen-data-design`에 [첫 화면 데이터 선로딩 설계 메모](design/2026-12-11-first-screen-data.md) `[설계 필요]`를 로컬 커밋했다(push 안 함). `feat/fullstack/mini-lms` 브랜치만 만들고 작업은 시작하지 않았다.
- 확인한 것: 메뉴·역할 이름 테스트(`identity.test.ts` 10개)는 먼저 실패를 본 뒤 통과했다. 타입 검사 통과. 개발 서버 Playwright 캡처로 아래를 확인했다.
  - 홈 1440/1100/600: 배너·바로가기 위치·높이 일치
  - 로그 메뉴와 리다이렉트, LAB팀 접근 시 404 화면
  - 문서 용지 2560/1440: 계산값 880px
  - 관리자 홈 1440/1100, 직원 관리, 권한 없음 화면
- 미실행: 전체 `/check`, `scripts/visual`, 변경 전후 전체 화면 대조, 리뷰·독립 검증.
- 커밋 `da3d9b0`, `ee9d8ce`, `1628479`, `1cd2fbf`, `386b13c`, `e25fd5d`. PR #49에 추가. merge 없음.

## 2026-12-10 우측 도구 패널·홈 재구성·라이브러리 필터·AI LAB 넓은 화면

- 우측 레일의 알림·캘린더·오목이를 하나의 회색 비모달 패널로 통합했다. 사용자 선택에 따라 콘텐츠를 밀지 않고 겹쳐 띄우며 dim은 없다. 패널은 레일 경계에서 잘려 나와 레일 위로 지나가지 않는다. 알아보기·테마 변경은 맨 위로 버튼 위로 옮겼다. 떠 있던 오목이 대화창(`OmokChatFrame`)은 제거했다. 템플릿 배너도 같은 패널을 연다. 오목이 프로필 이미지를 새 일러스트로 교체했다.
- 홈은 업무 브리핑 배너를 오목이 오늘 일정 배너(최대 2개, 나머지 "외 N개")로 바꿨다. 인사말을 42px로 키웠다. 업무 데스크 탭을 제목 오른쪽에 두고 목록을 우측 열 바닥에 맞췄다. 미니 캘린더는 제거하고 부서 업무 현황 위젯을 추가했다(부서 문서 종류별 집계). 학부모 메일 발송 현황은 Document API 연결 전이라 표시하지 않는다.
- 템플릿·블록 필터는 가로 스크롤과 가장자리 흐림(`ScrollFade`)으로 바꾸고, 새 템플릿 버튼을 필터 오른쪽에 두었다. AI LAB 결과 카드는 넓은 화면에서 늘어지지 않게 하고 최대 1680px로 가운데 정렬했다.
- 확인한 것: 새 단위 테스트(`toolPanel` 7개, `todayBrief` 2개, `departmentStatus` 3개)는 먼저 실패를 본 뒤 통과했다. 타입 검사 통과. 개발 서버(3000)에서 Playwright 캡처로 패널 열림·전환·닫힘·Esc 포커스 복귀, 모바일 600px, 홈(서비스·LAB 프리뷰), 블록·템플릿, AI LAB 2560/1920/1440 완료 화면을 확인했다.
- 미실행: 이번 변경에 대한 전체 format·lint·test·build(`/check`), 변경 전후 전체 화면 대조, 저장소 `scripts/visual` 실행(셀렉터만 새 패널로 수정), 리뷰·독립 검증.
- 교훈: [레이어 없는 전역 CSS가 유틸리티를 이기는지 계산된 스타일로 확인한다](lessons/2026-12-10-global-css-overrides-utilities.md).
- 커밋 `7b153dd`, `00e6b43`, `d4629ae`, `e3d25c1`. 브랜치 `feat/fullstack/right-tool-panel` push. 사용자 로컬 파일(`claude_message.md` 삭제, `apps/papers_web/AGENTS.md`, `message.md`)은 포함하지 않았다. merge 없음.

## 2026-12-10 문서 용지 높이·툴바 배경 후속 수정

- 문서 툴바의 별도 `#f5f5f7` 배경을 캔버스와 같은 `bg-muted`로 통일했다. 용지는 `flex: 1 0 auto`로 최소 화면 높이를 채우면서 긴 본문을 모두 포함하고, 툴바는 축소되지 않도록 했다. 태블릿의 최소 높이 해제도 제거했다.
- 변경 전 데스크톱 용지가 860/680px에 고정돼 80개 문단이 흰 배경 밖으로 넘치는 문제와 태블릿 짧은 용지 문제를 재현했다. `editor-paper.mjs`로 기존/짧은/긴 본문·하단 스크롤·저장 후 재편집·다시 짧게 줄이기를 검사했다.
- 1920×1080·1500×900·1024×768·768×1024에서 개발/프로덕션 각각 24개 상태 기록과 경계·색상·높이 검사를 통과했다. 변경 파일 format/lint, 전체 typecheck, 서버 에디터 테스트 5개와 기본 production build 통과. 프리뷰/모의 API의 Chromium 검증이며 실제 Safari 검증은 아니다.
- [PR #44](https://github.com/hwaryongsunjeong/Papers/pull/44)에 후속 반영. 산출물: 저장소 밖 `pb-visual-tools/editor-paper-20261210/editor-paper/{before-stable,after-stable,production}`. 초기 촬영 대기 시간 실패 기록도 보존했다.

## 2026-12-10 웹 기반 정리·UI 개선 PR 제출

- 사용자 요청에 따라 `refactor/fullstack/web-foundation`을 원격에 푸시하고 [PR #44](https://github.com/hwaryongsunjeong/Papers/pull/44)를 `main` 대상으로 생성했다. 아래 날짜별 `push·merge 없음`은 당시 작업 종료 시점의 기록이다.
- 검증에 포함됐던 기존 레이아웃 수정 7개 파일을 `b1b8273`으로 커밋해 제출 코드와 검증 당시 앱 소스를 맞췄다. 로컬 메시지 파일 변경과 Next가 생성한 `apps/papers_web/AGENTS.md`는 포함하지 않았다.
- `origin/main`과 가상 병합 시 충돌 없음. PR에는 누적 변경 범위, 실제 검사 결과, 프리뷰/모의 API 검증 한계와 설계 문서 링크를 기록했다. 코드 병합은 하지 않았다.

## 2026-12-10 UI 세부 수정·로딩 화면·사이드바와 알림 설계 검토

- 사용자 지적 6–19를 반영했다. AI 점수 정렬/투명도, 상세 닫힘 모션, 비교 전후 카드 높이, 선택 모델만 보고서 생성, CSV 제목 간격을 수정했다. 기존 전체 비교 보고서의 텍스트 배치도 전후 대조에서 발견한 차이를 복원했다.
- 템플릿 4종의 예시 차트와 블록 목록의 차트 3종을 제거했다. AI LAB·보고서와 이미 저장된 사용자 차트 데이터는 유지한다. 칸반/캘린더 전체 너비, 300px 우측 일정 패널, 색상 팔레트/HEX 입력, 홈 하단 여백, 작성 문구/설명 간격, 편집·열람 표 세로선을 반영했다.
- 실제 배치 공통 모듈을 사용하는 스켈레톤 21종과 동적 에디터 로딩을 구성했다. 네 크기의 84개 로딩 화면, 79개 경로/역할의 836개 반응형 기록, 기존 작업 흐름 및 프로덕션 세부 검사로 확인했다. 홈 업무 가이드 상세/연결도 프로덕션에서 132개 기록으로 재확인했다.
- 전체 format·lint·typecheck, 테스트 43개 파일 186개, 기본 프로덕션 build 통과. 마지막 보고서 텍스트 복원 뒤 관련 테스트·타입·빌드·프로덕션 UI 검사를 다시 통과했다. 원본 소스 별도 실행, 기록 시점 재검증, 픽셀/컨트롤 차이와 한계는 [검증 기록](design/2026-12-10-ui-detail-verification.md)에 남겼다.
- 전후 기준 1,079개 중 제거된 차트 3개를 제외한 1,076쌍을 대조했다. 요청 변경 범위 밖 컨트롤 불일치는 0개다. 101개 유지 기록에 남는 각 1–74픽셀의 래스터 차이와 동일 원본 반복 촬영을 별도로 기록했으며, 원시 픽셀 완전 일치로 표현하지 않는다.
- 기획서/전환 문서/현재 서버 코드를 대조하고 공식 Slack·Discord·AWS 문서를 재확인해 [메뉴·도구·누락 기능·알림 설계](design/2026-12-10-navigation-notifications-review.md)를 작성했다. 기존 앱 내부 알림 저장과 아직 없는 외부 전달 경로를 구분했다. 외부 발송이나 DB/API/인프라 계약 변경은 하지 않았다.
- 구현 커밋 `35a941f`, `bff0dd3`, `af99bda`, `224cb9a`, `12e1832`; 검증 도구 `9f9f7f7`, `c1e6b73`. 시작 시 사용자 변경과 localhost:3000을 유지했고 비교용 3310·3311은 종료했다. push·merge 없음.

## 2026-12-09 역할별 홈 업무 노트와 상세 콘텐츠

- 직원·팀장·대표 홈에 이미지 배너와 노트 카드로 구성한 공통 업무 노트 섹션을 추가했다. 서비스팀은 보고 작성, LAB팀은 모델 비교, 대표는 보고 해석 콘텐츠를 우선 보여 준다.
- 상세 노트 4편에 교육 업무 예시 표, 목차, 개인 점검 체크리스트, 관련 노트와 실제 양식·보드·확정 보고 연결을 구현했다. 문서 연결에는 기존 열람 권한과 확정 상태를 적용한다. 서비스팀은 AI LAB 대신 학습 데이터 분석 요청 양식으로 연결한다.
- 정적 콘텐츠·역할별 동선·카드·홈 섹션·상세 화면·사이드 패널·체크리스트를 `features/work-notes`에 분리했다. 이전 공개 소개·가이드·요금제는 복원하지 않았다. 체크리스트는 문서 상태를 바꾸지 않는 개인 점검용이다.
- 변경 전후 홈 48개 상태를 대조해 기존 컨트롤 누락과 초기 위치·크기 차이가 없음을 확인했다. 1920×1080 / 1500×900 / 1024×768 / 768×1024의 프로덕션 16개 역할 조합에서 496회 캡처·실패 0개, 최종 서비스팀 연결 변경분은 8개 조합·82회 캡처·실패 0개다. 호버·키보드·체크박스·목차·뒤로 가기·반응형 패널·연결 화면을 확인했다.
- format·lint·typecheck, 43개 파일 185개 테스트와 최종 프로덕션 build 통과. [구현·검증 기록](design/2026-12-09-home-work-notes.md)에 범위·발견한 문제·수정·재현 방법을 남겼다. Chromium 에뮬레이션 기준이며 실기기·실서버 API 연동은 검증하지 않았다.
- 구현 `3859e30`, 목차 내비게이션 수정·흐름 검증 `bd21d66`. 기존 사용자 미커밋 변경과 localhost:3000 유지, push·merge 없음.


## 2026-12-09 데스크톱·태블릿 반응형 수정과 전후 검증

- 1920×1080, 1500×900, 1024×768, 768×1024에서 실제 콘텐츠 너비에 맞춰 홈·대표 홈·문서·캘린더·라이브러리·AI LAB·보고서·구성원 배치를 조정했다. 좁은 화면의 문서 코멘트/작성 패널은 본문 아래로 이동하며, 모달·툴바·작업 버튼을 재배치했다.
- 터치 시 문서 메뉴가 즉시 닫히던 문제, 문서와 코멘트의 세로 겹침, 작성 헤더 버튼 잘림, 직원 표의 글자 단위 줄바꿈을 수정했다. 기존 마우스 호버·업무 흐름은 유지한다.
- 변경 전후 페이지 상태 820개씩, 작업 흐름 747/749개를 기록·대조했다. 기존 기록 누락 0개, 최종 흐름 실패 0개. 태블릿 회전·터치와 26개 블록 전체 미리보기, 프로덕션 208개 상태를 추가 확인했다. 세부 범위·차이는 [검증 보고서](design/2026-12-09-responsive-review.md)에 기록했다.
- 전체 format·lint·typecheck, 테스트 42개 파일 175개, 최종 프로덕션 build 통과. Chromium 에뮬레이션 기준이며 실기기·실서버 API 통합은 검증 범위 밖이다.
- 커밋 `f074c11`, `d861e7b`, `db9f5f3`. 기존 사용자 미커밋 변경과 localhost:3000 유지, push 없음.

## 2026-12-09 프론트엔드 모듈 정리·공개 페이지 제거·화면 보존 검증

- 이전 PaperBird 메인(`/welcome` 및 서버 비로그인 홈 랜딩), 소개, 가이드, 요금제와 전용 코드·연결 링크를 제거했다. Papers 업무 홈과 문의·정책 페이지는 유지한다. 커밋 `8864096`.
- 공통 액션 스타일, 프로필 필드, 직원 모달·상태, 캘린더 칩·보기·필터·설정, 대표 보고 목록·표시 함수, AI 상세 패널을 분리했다. 동일한 방향별 padding 189개 묶음을 축약해 중복 유틸리티 567개를 줄였다. 앱 소스는 순 1,441줄 줄었다. 커밋 `db5ca9b`.
- 변경 전 82개 경로/역할을 3개 화면 크기로 촬영하고 호버·탭·셀렉트·12개 작업 흐름을 기록했다. 기준 3,410개 중 삭제 페이지 후속 상태를 제외한 3,271개를 비교했다. 유지 화면 2,996개의 컨트롤 위치·크기·스타일·상태가 일치하고 누락은 없다. 발견한 종일 전환 모달 스크롤 변화는 수정 후 49개 일정 상태를 재검증했다. 커밋 `53c194a`.
- 원본 코드를 별도 서버에서 재실행해 초기 로딩과 호버 기록 시점 차이를 대조했다. 729개 기록에 남은 각 1~21픽셀은 색상 반올림과 래스터 경계 차이이며 원시 픽셀 완전 일치로 주장하지 않는다. 전체 차이·재촬영 출처·픽셀 조사와 검증 범위는 [작업 보고서](design/2026-12-09-frontend-preservation-review.md)에 기록했다.
- 전체 프론트엔드 format·lint·typecheck, 42개 파일 175개 테스트, 프로덕션 build 통과. 최종 촬영 도구 format·lint도 통과했다. 실서버 API 통합과 독립 에이전트 리뷰는 이번 검증 범위 밖이다.
- 기존 사용자 미커밋 변경과 localhost:3000을 유지했다. 비교용 서버만 종료했고 push하지 않았다.


## 2026-12-09 첨부 12개 화면 공통 스타일·문서·AI 보고서 수정

- 공통 Surface가 shadcn 버튼·입력·선택 컨트롤을 덮어쓰던 선택자를 분리했다. 탭은 한 가지 기본 스타일을 사용하며 공간이 부족하면 줄바꿈한다. 탭 가상 요소가 영역 밖으로 나가 스크롤을 만드는 문제도 제거했다. 일정 필터는 Radix Checkbox로 바꾸고, 일정 폼의 기본 fieldset 테두리를 없앴다. 폼만 스크롤하고 저장·취소는 하단에 남도록 했다.
- 문서 메뉴는 펼친 사이드바에서 아코디언, 접힌 사이드바에서는 오른쪽 호버 메뉴로 동작한다. 메뉴 그룹 클릭만으로 페이지를 이동하지 않는다. 오목이는 위치 이동 없이 scale/opacity로 열고 닫으며 reduced-motion 동작을 유지한다. 커밋 `784c3f3`.
- 문서 읽기·작성 본문을 가용 너비로 확장하고 작성 용지가 남은 높이를 채우도록 했다. 새 템플릿 모달은 실제 콘텐츠 영역의 위치·크기를 사용하고 작성 화면과 같은 BlockNote 툴바를 쓴다. 카드 미리보기는 원본 640:420 비율과 안쪽 여백을 유지하며 왼쪽을 자르지 않는다.
- 막대·추이·도넛 차트 블록을 추가했다. 제목·항목·수치·단위·차트 종류를 편집할 수 있고 템플릿/문서에 저장된다. 교육 템플릿 12종 중 주간/월간/강좌 성과/CS 양식에 차트를 추가했다. 교육 블록은 14종, 전체 기본 블록은 26종이다. 기본 썸네일 38개를 확인했고 변경된 7개 이미지를 갱신했다. 슬래시 메뉴에서 기본 블록과 양식의 이름 충돌로 발생하던 React key 경고도 제거했다. 커밋 `88da765`.
- AI LAB은 처음에 블러 처리된 카드 위 중앙 설정 패널에서 모델·CSV·가드레일을 선택한다. 비교 후에는 결과 카드와 하단 작업 영역이 나타난다. 레이더를 확대하고 중앙 수치의 흰색 배경을 복원했으며 1366×768에서 상세 버튼과 하단 버튼이 겹치지 않도록 차트 높이를 조절했다.
- AI LAB 상세는 6개 핵심 지표, 과목별 정확도/설명 품질 차트, 안전성, 응답 성능, 27개 세부 지표를 담은 대시보드다. 생성 보고서는 결과 스냅샷을 저장해 읽기 전용 전용 뷰어에서 차트·비교표·과목별 분석·해석·후속 검토로 렌더한다. 이전 텍스트 보고서는 저장된 수치만 복원하고 세부 결과를 만들어 채우지 않는다. 확정 문서는 코멘트를 숨기고 프리뷰 저장도 거부한다. 상태·수정 불가 표시 높이와 작성자·날짜의 헤더 정렬도 맞췄다. 커밋 `03cce04`.
- 홈 미니 캘린더를 밝은 중립색·버건디로 바꾸고 배너 우측 집계는 피치색으로 구분했다. 대표 홈은 열람 가능한 확정 문서의 집계, 최근 보고, 부서별 도착 정보, 저장된 AI 평가 차트, 문서 유형 분포, 부서별 보고 목록으로 구성했다. 커밋 `032e11e`.
- 확인: 변경 TS/TSX 58개 format/lint 통과, Vitest 42개 파일 175개 테스트 통과, Next.js 프로덕션 빌드/타입 검사 통과. 빌드 시 저장소 밖 상위 pnpm-workspace.yaml을 무시한다는 기존 경고 1건이 있다. 브라우저에서 390·1366·1440·1920px 관련 화면을 직접 캡처해 확인했다. 탭 넘침, 아코디언/호버 이동, 오목이 모션, 일정 저장/새로고침, 차트 추가/편집/저장/복원, AI 비교→상세→보고서→새로고침, 확정 문서 댓글 없음, 문서 작성 너비, 대표 홈을 확인했다. 최종 흐름의 console.error·console.warning·pageerror는 0건이다. 독립 에이전트 리뷰는 수행하지 않았다.
- 경계: 실제 AI 평가·가드레일 실행·계정/문서 API 전환은 이번 UI 수정에 포함하지 않았다. AI 수치는 모의 결과이며 보고서에도 표시한다. 캘린더 확장 기능은 기존 세션 프리뷰다. 기존 사용자 미커밋 변경은 별도 보존했고 push하지 않았다. localhost:3000을 유지한다.


## 2026-12-09 첨부 화면 후속 개선·대표 보고함·그룹웨어 캘린더

- 직원 홈 날짜를 제거하고 브리핑 구분선·하단 작업실 높이를 정리했다. 홈/칸반 본문을 최대 1200px로 가운데 정렬하고 칸반 선택 메뉴 폭을 넓혔다. 라이브러리 탭의 flex 축소를 막고 카드 미리보기 비율·메타데이터 정렬·배너 제목을 조정했으며 최근 사용 양식 영역은 제거했다.
- AI LAB은 첨부 표의 기본 정확도·복합 정확도·설명 품질·부적절 요청 거절률·응답 속도·처리량 6개 항목을 사용한다. 상세에는 과목별 정확도/설명 품질 등을 포함한 27개 세부 수치를 표시한다. 낮을수록 좋은 항목은 차트 방향을 반영하고 단위를 수치 옆에 배치했다. 차트 중앙은 숫자만 표시하며 부제를 제거하고 가드레일 스위치 손잡이 위치를 수정했다. 1366×768에서도 초기 비교 화면이 콘텐츠 영역 한 화면에 들어온다. 평가 수치는 모의 결과이며 실제 평가 API는 연결하지 않았다.
- 대표 홈을 최신 보고·부서별 보고·최근 보고 흐름으로 재구성했다. 대표 메뉴는 홈/보고받은 문서/직원 관리이며 `/reports`에서 두 부서의 확정 문서를 검색·필터링하고 같은 화면에서 읽는다. 대표 문서의 댓글 영역과 중복 확정 문서 수 박스를 제거했다. 기존 부서 문서 진입도 통합 보고함으로 연결한다.
- 직원 관리는 요약·검색·부서 필터·표를 정리했다. 생성 모달 제목을 중앙에 크게 배치하고 설명을 제거했다. 새 로그인 ID는 이메일로 검증하며 이전 프리뷰 계정의 일반 ID는 호환 저장한다. 계정 발급·초기화는 기존 화면 프리뷰 범위다.
- 알림을 가운데 정렬하고 중복 제목·이전 게임사 예시를 제거했다. 프리뷰 알림은 현재 신원으로 읽을 수 있는 부서 문서에서 만들고 대표에게는 확정 문서만 표시한다. 템플릿 12종과 교육 블록 11종에 가상 교육 운영 본문·표·진도/점수 예시를 채웠고 전체 기본 양식 썸네일 35개를 다시 캡처했다.
- 캘린더는 첨부 시안과 [NAVER WORKS 공식 기능](https://naver.worksmobile.com/products/naver-works/calendar/)을 참고해 월/주/일 보기, 여러 날 일정과 겹치는 시간 배치, 날짜 선택, 생성/상세/수정/삭제, 종일/반복, 검색·캘린더별 필터를 구현했다. 프리뷰에서 캘린더 생성/색상/공유 설정, 참석자 이메일·즐겨찾기, 장소·회의 링크, 참석 응답, 설비 중복 예약 차단과 다음 빈 시간 찾기를 제공한다. 홈 미니 캘린더도 여러 날 일정을 표시한다.
- **캘린더 연동 경계:** 확장 정보는 브라우저 세션 프리뷰에 저장한다. 실제 사용자 간 공유·초대 알림·참석자 가용 시간·설비 예약 동시성은 미연동이다. 서버 모드에는 현재 API가 지원하는 필드만 노출한다. 반복은 최대 52개 로컬 일정으로 생성하고 수정/삭제는 선택한 회차에만 적용한다. DB·공개 API 계약은 변경하지 않았다. 후속 서버 연동에는 권한·반복 시리즈·설비 예약 계약 설계가 필요하다.
- 맞춤법 후속 제안(미구현): [한국어 Hunspell 사전](https://github.com/spellcheck-ko/hunspell-dict-ko)과 사내 용어 사전으로 단어 오타를 검사하고, 띄어쓰기·문장 교정은 선택 문단을 기존 모델 게이트웨이에 요청하는 별도 동작으로 구성한다. BlockNote에서 제안을 표시하고 사용자가 적용/되돌리기를 선택하며 편집 후 도착한 오래된 응답은 버린다.
- 확인: typecheck·변경 lint/format 통과, Vitest 41개 파일 172개 테스트 통과. 데스크톱/390px 주요 화면, 대표의 댓글 없는 문서 열람, 이메일 계정 생성, AI LAB 모의 비교/27개 상세/1366×768 높이, 라이브러리 탭 겹침 없음, 캘린더 월/주/일·저장/수정/삭제/새로고침 복원·여러 날 일정·설비 충돌/다음 빈 시간·캘린더 생성을 브라우저로 확인했다. 확인 흐름 pageerror 없음. 프로덕션 build와 실제 API E2E는 실행하지 않았다.
- 작업별 커밋을 남겼고 push하지 않았다. 기존 사용자 변경은 별도 보존하며 localhost:3000 개발 서버를 유지한다.

## 2026-12-09 message.md 화면 정리 완료

- 요청 항목별 결과는 [완료 목록](design/2026-12-09-message-ui-completion.md)에 기록했다. 로그인·404·홈·라이브러리·AI LAB과 공통 타이포그래피, 입력/선택/툴팁, 스켈레톤을 정리했다.
- 홈은 배경 이미지가 있는 브리핑 아래 내/팀 업무 데스크를 같은 폭으로 나눴다. 캘린더는 첨부 시안의 어두운 바탕·초록 선택일과 일정 추가 링크를 적용했다.
- AI LAB은 최신 요청에 따라 원형 항목 차트를 제거하고 카드별 6축 레이더와 6개 지표 막대로 교체했다. 차트 → 막대 순차 GSAP, 모델명 전환, 가드레일 Switch, 콘텐츠 영역 상세 대시보드(24항목)와 보고서 작성 흐름을 구현했다. 모델·점수는 시연용이며 가드레일은 UI 설정/보고서 기록만 제공한다. 실제 평가 서버는 연결하지 않았다.
- LAB 칸반 새로고침 시 프리뷰 신원 복원 전에 접근을 판단하던 문제를 저장소 준비 대기로 수정했다. 오목이 진입 시 자동 포커스/변환 충돌과 테마 토스트 퇴장을 덮어쓰던 전역 CSS 애니메이션도 수정했다.
- 확인: typecheck·변경 lint/format 통과, 웹 40개 파일 165개 테스트 통과. 데스크톱/390px 주요 화면, 선택창 동일 폭, 입력 포커스, CSV 비교 잠금/순차 결과/상세/보고서, 채팅·토스트·툴팁 모션과 reduced-motion 확인. 확인 흐름 pageerror 없음. 최종 보조 페이지 스켈레톤 추가 후 typecheck/해당 lint 재통과. 프로덕션 build와 실제 API E2E는 실행하지 않았다.
- 작업별 커밋: `89115c8`, `8e546a2`, `94f3874`, `cf18b16`, `aaa1694`, `87411e3`, `1f43ccd`. 이번 작업은 push하지 않았다. 기존 사용자 변경은 보존하고 개발 서버 localhost:3000을 유지한다.

## 2026-12-09 카드 정렬·도구 순서·콘텐츠 너비와 대비

- 칸반 카드 화살표를 우상단 absolute로 배치하고 배지가 없는 문서의 빈 상단 행을 제거했다. 제목 오른쪽 여백으로 겹침을 방지하며 빈 본문 문단도 렌더하지 않는다.
- 우측 도구는 알림 → 캘린더 → 알아보기 → 테마 변경 → 오목이 순서다. 맨 위로 버튼은 하단에 유지한다.
- 프로필/프리뷰 설정은 최대 1080px, 서버 설정은 1120px로 제한했다. 직원/대표 홈은 1440px, AI LAB은 기존 1200px 최대 너비를 사용한다. 셸의 자식 mx-0 규칙과 충돌하지 않도록 self-center로 가운데 정렬한다. 칸반과 문서 작업 화면의 가로 공간은 유지한다.
- 공통 보조 텍스트와 회색 바탕의 대비를 높이고 프로필 필드 라벨·선택 메뉴·프로필 패널의 위계를 강화했다. 외곽선을 추가하지 않았다.
- 확인: typecheck·변경 lint/format 통과. 1920px에서 프로필/설정/홈/AI LAB 너비와 중앙 정렬 오차 0px 확인, 카드 화살표 absolute/배지 없는 제목 상단 15px, 도구 DOM 순서 확인. 390px 네 화면 가로 넘침 없음, 최종 확인 흐름 pageerror 없음. 전체 테스트/build는 실행하지 않았다. 별도 확인 중 LAB 칸반 직접 새로고침의 초기 프리뷰 신원에 따른 이동이 발견되어 이번 카드 검사는 셸 메뉴 진입으로 확인했다. 초기 신원 복원과 접근 판정 순서는 후속 수정 대상이다.
- 작업별 커밋 완료, push하지 않았다. 기존 사용자 변경은 포함하지 않았다.

## 2026-12-09 검색 입력 배경·AI LAB 원형 항목 차트

- 칸반 검색 입력의 내부 배경을 투명하게 하고 검색 아이콘을 포함하는 바깥 영역에 배경을 적용하여 색상 차이를 제거했다. 기존 사용자 변경은 커밋에서 제외했다. 커밋 `0c05ea1`.
- AI LAB의 레이더와 기존 점수 게이지를 제거하고 모델 카드 3개에 각각 24개 평가 항목의 방사형 막대를 표시한다. 회색 원형 트랙 안에서 항목별 점수만큼 채우며 GSAP로 각 칸을 순차 실행한다. 모든 칸이 채워진 뒤 중앙 정확도가 fade-up과 카운트업으로 나타난다. 마우스를 따라가는 툴팁으로 항목 이름·설명·점수를 보여주고 키보드 포커스·Escape도 지원한다.
- 상세와 생성 보고서도 같은 24개 항목을 사용한다. 항목과 점수는 화면 시연용이며 실제 AI 평가 기준이나 API 계약을 확정하지 않았다. CSV 첨부·실행 잠금·A/B/C 순차 비교·초기화·보고서 작성 흐름을 유지한다.
- 확인: typecheck·변경 lint/format 통과. 브라우저에서 1~23칸 진행 중 중앙 점수 숨김, 24칸 완료 후 fade-up/카운트업, 포인터 추적 툴팁·키보드·상세 24항목·보고서 생성 확인. 390px 가로 넘침 없음, reduced-motion 즉시 표시, pageerror 없음. 전체 테스트/build/실제 API E2E는 실행하지 않았다.
- 작업별 커밋 완료, push하지 않았다. 기존 사용자 미커밋 변경과 개발 서버는 유지한다.

## 2026-12-09 그룹웨어 화면·내비게이션·AI LAB·오목이

- 검색 페이지와 좌측 검색 메뉴, 홈 검색창, `/` 검색 단축키와 기존 링크를 제거했다. `/search`는 404다. 알림 등이 공유하는 검색 도메인의 데이터 코드는 유지한다. 캘린더는 우측 도구 모음으로 이동했고 모바일 전체 메뉴에서는 접근을 유지한다. 역할·부서 프리뷰 메뉴는 240px, 외곽선 없는 중립색 선택 행으로 정리했다. 커밋 `2a51cf1`.
- 공통 버튼·입력창·FormSelect·드롭다운·팝오버·Card의 둥근 외곽선을 없애고 배경색으로 구분한다. 키보드 포커스와 오류 표시는 유지하며 입력 오류에 ring을 적용한다. 링크·버튼뿐 아니라 메뉴·탭·선택 항목·체크박스 등 클릭 가능한 컨트롤에 pointer, 비활성에는 not-allowed를 적용했다. 커밋 `9ab9ede`.
- 직원/팀장 홈을 업무 브리핑, 최근/작성/검토/즐겨찾기 문서 데스크, 팀 확정 문서, 최근 문서 변경/코멘트로 재구성했다. 기존 문서 데이터로만 구성하며 가짜 공지·업무 실적은 추가하지 않았다. 우리 팀 작업실을 유지하고 개인 캘린더는 청회색으로 정리했다. 기본 콘텐츠는 1600×1000에서 내부 스크롤 없이 화면 높이를 사용한다. 커밋 `da74737`.
- 프로필을 직원 소개 영역과 기본 정보 편집 영역으로 분리하고 개인 일정·보안/알림 연결을 추가했다. 프리뷰 역할/부서 전환 시 편집 폼을 분리하여 다른 프로필의 초안이 남지 않도록 했다. 인증된 서버 설정 화면도 외곽선 없는 동일 계열 패널을 사용하며 API 동작은 유지한다. Dribbble [직원 프로필](https://dribbble.com/shots/25952272-HR-Dashboard-Employee-Profile), [직원 인트라넷](https://dribbble.com/shots/15575055-Employee-Intranet-Dashboard)의 정보 배치를 참고했다. 커밋 `c2e1d53`.
- AI LAB은 최신 사용자 요청에 따라 맥락 유지 옵션을 제거했다(v8 원문의 옵션 변경 요청 기록). 준비/시연 안내와 반복 설명을 메인 화면에서 제거하고, 평가 질문 CSV와 초당 평가 요청처럼 운영자가 이해하기 쉬운 표현을 사용한다. 모델 카드는 외곽선 없는 색상별 패널로 재구성했다. 레이더는 별도 카드 없이 확대하고 준비 상태는 LOCK으로 표시한다. 수치·항목 선택·진행 막대를 키우고 비교 영역 너비를 제한했다. 첨부 영역과 비교 버튼 높이는 모두 56px다. A→B→C 잠금/순차 결과, 상세, 초기화, 보고서 흐름은 유지한다. 실제 평가 서버는 연결하지 않았으며 상세/생성 보고서의 모의 결과 구분은 유지한다. 커밋 `31c6d7f`.
- 오목이 채팅은 최대 높이 700px, 제목 16px/부제 10px/본문·입력 12px로 조정하고 X를 헤더 우상단으로 옮겼다. 처음 열었을 때 인사 화면에 내부 스크롤이 생기지 않도록 했다. 공통 ChatFrame에서 GSAP로 입장 0.4초/퇴장 0.28초 수직 이동을 처리하고 페이드·기본 팝 애니메이션을 제거한다. 닫기 모션 완료 후 Radix를 닫고 포커스를 복원한다. reduced-motion에서는 즉시 열고 닫는다. 커밋 `3b67c8b`.
- 확인: 변경 lint/format·typecheck 통과. 검색 경로 삭제에 맞춰 Next route typegen을 갱신했다. 내비게이션 기존 테스트 10개 통과. 브라우저에서 검색 진입점 없음/404, 우측 캘린더, 메뉴 border 0, 프로필 저장·새로고침·역할별 폼 분리, 채팅 최초 스크롤 0/닫힘 중 opacity 1/제목 16px, reduced-motion Escape 확인. AI LAB 순차 비교·상세·보고서 생성, 첨부/비교 56px, 390px 홈·프로필·AI LAB 가로 넘침 없음, 공통 입력 변경 후 로그인 입력 표시를 확인했다. 최종 흐름 pageerror 없음. 전체 테스트/build/실제 API E2E는 실행하지 않았다.
- 기존 사용자 미커밋 변경과 localhost:3000 서버는 유지한다. 작업별 커밋 완료, push는 하지 않았다.

## 2026-12-08 라이브러리 보정·직원 홈·AI LAB 비교 화면

- 즐겨찾기 별이 부모의 회색 글씨를 상속하던 문제를 고쳐 선택 시 노란색으로 유지한다. 복사 툴팁 제거, 템플릿 사용 버튼 32px, 미리보기 우측 폭 최소 340px/전체 32%, 화면 높이에 맞춘 패널과 본문 내부 스크롤을 적용했다. 오목이 대화창은 350px × 최대 560px, 배너는 최소 높이 160px로 조정했다. 커밋 `085805f`.
- 새로고침 시 저장된 프리뷰 부서·역할 복원 전에 기본 신원으로 권한을 판단하던 것이 일시적인 접근 불가 문구의 원인이었다. 저장소 준비 전에는 스켈레톤을 표시한다. 다른 부서와 대표의 양식 접근 제한은 유지한다. 실제 API 권한을 대체하는 변경은 아니다.
- 직원/팀장 홈에서 문서 작성 버튼과 큰 히어로를 제거하고 문서 상태 4종, 문서 보관함, 개인 캘린더, 확인할 일, 최근 대화, 팀 작업실로 구성했다. 1366×768·1600×900에서 프리뷰 기본 콘텐츠가 한 화면에 들어온다. 개인 캘린더는 기존 캘린더 데이터 소스를 공유하며 날짜 선택·월 이동·선택 날짜 일정 페이지 이동을 제공한다. 기존 홈의 부서 프리뷰 데이터 경계는 유지한다. 커밋 `bc08f49`.
- AI LAB은 3개 비교 카드의 눈금형 SVG 점수 게이지와 6축 레이더, 지표별 비교 막대를 함께 보여준다. GSAP로 모델 변경, 잠금, 순차 점수 공개와 레이더 확장을 연결했다. 모델별 차트 표시 전환과 지표 선택을 제공한다. CSV 선택/드롭, 공통 속도·맥락 옵션, 실행 중 잠금, 상세, 다시하기, 모의 보고서 생성 흐름을 유지한다. 지표와 점수는 예시이며 AI 평가 계약/서버 호출을 추가하지 않았다. 커밋 `6c91ade`.
- 확인: typecheck와 변경 파일 lint/format 통과. 브라우저에서 라이브러리 새로고침 중 잘못된 권한 문구 0회, 실제 다른 부서 접근 제한 유지, 별 노란색, 미리보기 384×770px(1600×900), 사용 버튼 32px 확인. 홈 문서 작성 버튼 없음과 월 이동 확인. AI LAB 입력 잠금·순차 결과·지표/범례·상세·초기화 확인, 390px/reduced-motion에서 CSV 오류·모델 변경·보고서 생성·가로 넘침 없음 확인. pageerror 및 GSAP 경고 없음. 전체 테스트/build/실제 API E2E는 미실행.
- 기존 사용자 미커밋 변경과 개발 서버는 유지했다. 작업별 커밋만 남겼으며 push하지 않았다.

## 2026-12-08 화면 밀도·라이브러리 캡처·모달 통일

- 칸반 상단의 부서·문서 문구를 제거했다. 일반 문서 아이콘 제거, 특별 보고서 배지 10px, 제목 상하 마진 0, 아바타 28px, 날짜 10px, 이동 화살표 상시 표시를 적용했다. 커밋 `c90e20c`.
- 라이브러리 카드 최소 260px 구조를 없애 템플릿 약 204px/블록 약 178px로 줄였다(제목 줄 수에 따라 늘어남). 우측 영역은 272px, 제목 18px/설명 12px로 줄였다. 기본 템플릿 12개·블록 23개는 실제 BlockNote 본문 캡처 PNG를 사용한다. 내용 해시 파일명으로 이미지 캐시를 갱신하며 갱신 스크립트를 추가했다. 사용자/서버 양식은 ID로 구분해 이름이 같은 기본 캡처를 잘못 보여주지 않는다. 캡처 없는 에디터 호버 미리보기는 실제 본문을 렌더한다.
- 기존 오목이 배너 이미지를 템플릿·블록 양쪽에 복원했고 클릭하면 기존 오목이 대화창이 열린다. 탭 글씨 12px, 필터 한 줄 가로 스크롤, 메인 직접 자식 가로 마진 0 및 일반 화면 본문 좌우 24px로 정리했다. 커밋 `3c1a751`.
- 공통 모달 외곽선 제거, 제목 20px/설명 12px, 일반 버튼·입력·셀렉트 높이 36px를 적용했다. 취소/닫기/그만두기/돌아가기 버튼이 있으면 기본 X를 숨기며 해당 버튼이 없으면 X를 유지한다. 새 문서·직원 관리·회사 멤버 편집·상태 이동·일정 등의 기본 select를 Radix FormSelect로 옮겼다. 커밋 `e5ef2f3`.
- 확인: typecheck·변경 lint 통과. 1600px 라이브러리 본문 x=메인 x+24, 탭 12px, 모달 외곽선 0·버튼/입력 36px·X 숨김 확인. 직원 생성에서 역할 LEAD/부서 lab 선택 후 FormData 확인. 390px 블록 필터 tablist 내부 가로 스크롤(너비 326px/내용 981px), 줄바꿈 없음, 필터 동작 및 배너 대화창 열림 확인. 콘솔 pageerror 없음. 전체 테스트/build/실제 API E2E는 미실행.
- 사용자 기존 미커밋 변경은 유지하며 이번 작업분만 나눠 커밋한다. push하지 않았다.

## 2026-12-08 인증 페이지 분할 레이아웃

- 인증 공통 레이아웃에서 알아보기 버튼을 제거했다. 첨부 시안의 좌우 1:1 구성에 맞춰 왼쪽 이미지 패널에 외곽 여백·12px 라운드·상단 로고/홈 링크·하단 카피를 배치하고, 오른쪽에 최대 420px 폼을 중앙 배치했다. Papers의 밝은 배경·종이새 일러스트·버건디 포인트는 유지한다. 모바일에서는 위아래로 쌓고 긴 폼은 페이지 스크롤로 접근한다.
- 로그인/가입/비밀번호 흐름/이메일 인증/온보딩/관리자 초대에 같은 레이아웃을 적용했다. 온보딩의 홈 이동 전 확인 콜백은 새 로고·홈 링크 양쪽에 연결했다. 이전 고정 위치 레이아웃과 사용하지 않는 이미지 스타일 recipe를 삭제했다. 인증 API와 입력 검증은 변경하지 않았다.
- typecheck·변경 lint/format·기존 로그인 SSR 테스트 통과. 로그인 데스크톱/모바일 캡처, 가로 넘침 없음, 알아보기 없음, 비밀번호 표시/숨기기 동작을 브라우저에서 확인했다. 실제 서버 로그인 E2E는 실행하지 않았다.

## 2026-12-08 홈이 이전 화면으로 돌아가는 분기 수정

- Dashboard에 남아 있던 `!product && role !== CEO` 분기가 원인이었다. 서버 product가 생기거나 직원 관리 확인을 위해 대표로 전환하면 이전 스페이스 폴더 홈을 렌더했다. 현재 홈 진입점에서 이 분기와 구형 홈 렌더를 제거했다.
- 직원/팀장은 EmployeeHome, 대표는 새 ExecutiveHome(두 부서의 확정 문서만 집계/표시)을 사용한다. 저장소 준비 전에는 스켈레톤을 표시해 초기 기본 역할의 홈이 잠깐 나오는 것을 방지한다. 홈의 데이터는 기존 부서 프리뷰 저장소를 유지하며 실제 v8 계정/문서 API 연동을 추가한 것은 아니다.
- typecheck·변경 lint/format·diff 공백 검사 통과. 브라우저에서 STAFF/LEAD/CEO 각각 다른 페이지 이동 후 홈 복귀와 새로고침을 확인했고 구형 인사말/스페이스 홈은 나타나지 않았다. 대표 홈 작성 링크 없음, 확정 문서만 표시, pageerror 없음. 화면 캡처 확인 완료.
- 수정 커밋 `6c81e54`. 사용자 요청에 따라 앞선 계정 화면 커밋과 함께 현재 브랜치에 push한다. 사용자 미커밋 변경은 포함하지 않는다.

## 2026-12-08 로그인·직원 관리·프로필·계정 설정 화면

- 로그인에서 게임사 문구·회원가입 링크·메일 재설정 링크·연결되지 않은 로그인 유지 체크를 제거하고 교육 문서/운영팀 문의/대표 계정 발급 안내로 정리했다. 실제 기존 로그인 API는 이메일 기반이므로 입력을 ‘로그인 아이디 (회사 이메일)’로 명시한다. 일반 아이디 로그인, 최초 비밀번호 변경 강제와 전 세션 차단 등 v8 Identity 서버 연동은 미구현이다.
- `/admin/users`는 대표 전용 프리뷰 직원 목록/검색/부서 필터/계정 생성/초기화 확인을 제공한다. Zod로 이름·아이디·역할·부서를 검증하고 아이디 대소문자 중복을 막는다. 로컬 계정 데이터만 세션 저장소에 기록하며 생성/초기화 결과의 시연 비밀번호는 메모리에 한 번 표시하고 닫을 때 폐기한다. 실제 인증 자격증명이 아니며 화면에 이를 명시했다. 서버 계정 발급·세션 무효화·초기화 이력·권한 검증은 후속 API 작업이다.
- `/me` 내 프로필과 `/account/settings` 계정 설정을 분리했다. 프리뷰 이름/연락 이메일/소개 저장과 알림 선택 저장, 비밀번호 형식·확인 입력 검증을 지원한다. 프리뷰에서는 비밀번호를 저장하거나 변경하지 않는다. 로그인 서버 데이터가 있으면 기존 SettingsEntry/ServerSettings 경로를 사용한다. 프로필 초기값은 저장소 준비 후 렌더하며 저장된 이름/연락처는 사이드바에도 표시한다.
- 하단 프로필 메뉴의 ‘계정 전환’을 제거했다. 상단 부서·역할 프리뷰 도구는 화면 확인용으로 유지한다.
- 검증: typecheck, 변경 lint/format, diff 공백 검사 통과. 기존 로그인 SSR 자격증명 비활성화 테스트 통과. 브라우저에서 직원 생성/초기화 결과 창, 목록 반영, 프로필 저장/새로고침 복원, 알림 저장, 계정 전환·회원가입 링크 제거와 pageerror 없음 확인. 전체 테스트/build/실제 API E2E는 미실행.
- 커밋 `950f9f0` 로그인 안내, `d9c14b3` 직원 관리, `238f704` 프로필/설정. push하지 않았다. AI LAB은 변경하지 않았으며 기존 사용자 작업과 localhost:3000을 유지했다.

## 2026-12-08 AI LAB 종이 카드 디자인 재정리

- 사용자 피드백에 따라 AI LAB을 문서/칸반과 같은 왼쪽 정렬 제목(28px), 12px 라운드, 중립 회색 작업 영역으로 바꿨다. 모델 카드는 겹친 종이·인쇄 라벨 형태이며 포인트 색은 평가 상태/주요 액션에 제한했다. 모델 선택·상세 버튼은40px, 비교/보고서 버튼은44px로 조정하고 업로드 영역과 분리했다.
- 모델 변경은 새 종이 진입과 인쇄선 순차 표시, 평가 잠금은 도장 등장, 진행 중은 종이 위 스캔선, 결과는 종이 안 SVG 링·숫자 그리기로 연결했다. GSAP 로직은 useModelCardMotion 훅으로 분리하고 reduced-motion·효과 정리를 유지한다. 결과 전환 시 사라진 도장에 애니메이션을 실행하지 않는다.
- 기존 CSV 검증·A/B/C 순차 비교·상세·다시하기·모의 보고서 생성 동작은 유지했다. 실제 모델이나 API를 추가하지 않았다.
- 검증: typecheck, 변경 lint/format, diff 공백 검사 통과. 1600px 준비/결과 캡처 확인, 브라우저 CSV 오류·입력 잠금·순차 결과·상세·확정 보고서 생성 성공. 600px 드롭·다시하기·reduced-motion·가로 넘침 없음. 최종 확인 흐름의 console.error/pageerror/GSAP warning 없음. 전체 테스트/build는 디자인 변경에서 재실행하지 않았다.
- 커밋 `a505a59`. push하지 않았으며 서버 localhost:3000과 기존 사용자 변경은 유지했다.

## 2026-12-08 직원 벤토 홈·AI LAB 모의 비교

- 현재 부서 프리뷰 직원/팀장 홈에 10개 벤토 섹션(업무 요약, 반려 문서, 이어서 작성, 최근 코멘트/답글, 검토 진행, 확정 문서, 즐겨찾는 문서, 공통 양식, 부서 작업 공간, 문서 검색)을 연결했다. 문서는 부서 저장소, 즐겨찾기는 기존 Zustand 세션 저장 경계를 사용한다. 준비되지 않은 학습/평가 집계는 수치를 꾸미지 않고 바로가기를 제공한다. 기존 서버 기반 Dashboard와 대표 화면은 유지한다.
- 작성 툴바와 우측 탭 영역은 48px로 맞췄다. 템플릿/블록은 1500px 이상에서 5열, 작은 화면은 3/2/1열이다. 우측 미리보기/소개 영역에 #f8f9fb를 적용했다.
- 사용자 요청 순서에 따라 `cf47473`, `e7fc3ed`까지 커밋한 뒤 origin/refactor/fullstack/web-foundation에 push를 완료하고 AI LAB 구현을 시작했다. 이후 홈 구성요소 분리·대비 보완은 `4cc4ae4`다.
- AI LAB은 LAB팀 직원/팀장만 접근한다. 더미 모델 5종에서 A/B/C 선택, 모델 변경 GSAP 입체 등장, 공통 CSV 파일 선택·드롭(.csv 1개/빈 파일 거부), 공통 요청 속도/맥락 옵션을 제공한다. 비교 중 업로드/옵션/선택을 잠그며 A→B→C 순서로 모의 점수 SVG 링·숫자·색을 애니메이션한다. 완료 후 상세 보기, 다시하기, 보고서 작성으로 전환한다. reduced-motion과 예약 타이머 정리를 포함한다.
- 모델·점수는 시연용이며 CSV는 서버로 전송하지 않는다. CSV 열 계약·실제 모델·평가지표는 확정하지 않았다. 보고서에 모의 실험임을 명시하며 기존 부서 저장소에 lab_report/확정 상태로 생성하고 뷰어로 이동한다. 상세 모달은 입력/옵션/점수만 표시한다. 실제 AI Lab/Document API 연결과 DB 변경은 범위 밖이다.
- 검증: typecheck·변경 lint/format·diff 공백 검사 통과, CSV 입력 검증 단위 테스트 통과. 브라우저에서 홈 즐겨찾기, 라이브러리 5열, 툴바/탭 각각48px, 모델 변경·CSV 오류·비교 잠금·순차 점수·상세·확정 읽기 전용 보고서 생성 확인. 600px 드롭·다시하기·reduced-motion·홈/AI LAB 가로 넘침 없음과 확인 흐름의 pageerror 없음. 전체 회귀/build/실제 백엔드 E2E는 미실행.
- AI LAB 커밋 `04914f7`. AI LAB 및 push 이후 보완 커밋은 아직 로컬이다. localhost:3000 유지. 기존 사용자 변경 파일은 별도 보존했다.

## 2026-12-08 댓글 수정과 작성 화면 외곽 정렬

- 현재 부서/프리뷰 댓글 UI에서 ‘작성자 답글 완료’를 제거하고 댓글 아래 작은 답글 액션을 왼쪽에 배치했다. 본인 댓글/답글 아래 수정 액션과 인라인 편집·저장·취소를 추가했다. 기존 작성자 1답글 제한, 읽기 전용 제한, 반려 사유 수정 금지를 유지한다. 실제 변경한 경우에만 updatedAt을 기록하며 시간 왼쪽에 (수정)을 표시한다. 저장 실패 시 입력은 유지한다. 부서 Zod 저장 스키마에도 수정 시각을 추가했다.
- 기존 서버 댓글 화면의 답글 완료 안내도 제거했다. 서버 댓글 수정 API는 이번 프리뷰 화면 작업 범위에 포함하지 않았다.
- 문서 작성에만 적용되던 100vh/상하 여백 0 예외를 제거했다. 선택된 개요/템플릿/블록 탭 배경은 흰색이다. AppLayout의 기존 사용자 padding 변경은 별도 보존했다.
- 검증: typecheck, 변경 파일 lint/format, diff 공백 검사 통과. 브라우저에서 본인 댓글 수정, 작성자 답글 등록/수정, 수정 표기와 완료 문구 제거를 확인했다. 1600px 화면의 뷰어/편집 콘텐츠 좌표·크기 동일(x300/y20/1248×960), 선택 탭 흰색과 pageerror 없음 확인. 전체 테스트/build/실제 API E2E는 미실행.
- 커밋: `fee42ba` 댓글 편집, `8ffdafd` 외곽/탭. 직원 홈은 v8 부서 권한을 바탕으로 10가지 콘텐츠를 대화에서 제안하며 아직 구현하지 않는다.

## 2026-12-08 편집 피드백 2차 반영

- 코멘트/답글 입력에서 ⌘+Enter 또는 Ctrl+Enter로 기존 등록 경로를 실행한다. 입력 조합 중에는 실행하지 않으며 권한·전송 중·결과 불확실 상태의 제한을 유지한다. 등록 버튼 왼쪽에 단축키를 표시했다.
- 편집 탭의 공통 높이와 화면별 높이 충돌을 정리했다. 카테고리는 공통(청회색), 서비스팀(녹색), LAB팀(보라색)으로 구분하고 브랜드 포인트 색을 쓰지 않는다. 블록 페이지 미리보기 링크를 제거했다.
- 사이드바 접기/펼치기를 GSAP 0.32초로 연결하고 중간 토글 및 reduced-motion을 처리한다. 조작 버튼은 로고와 같은 행 오른쪽의 테두리 없는 패널 아이콘이다. 사용자 AppLayout 변경은 그대로 보존했다.
- 로딩 표시를 화면 중앙 포털과 10% dim으로 바꿨다. 0.2초 등장/0.18초 퇴장과 기존 문구 순환을 유지하며 퇴장용 복제 요소는 상호작용/접근성 트리에서 제외하고 애니메이션 종료 후 제거한다.
- 부서 템플릿/블록 페이지는 이전 Library/LibraryCollection/LibraryPreview 디자인과 기능을 다시 사용한다. 이번에 추가했던 중복 DocumentLibrary는 삭제했다. 카드 최소 너비 200px와 최소 높이 260px로 긴 제목 잘림을 보완하고 사용자 블록 본문으로 문서 만들기 경로도 유지했다.
- 검증: typecheck, 변경 파일 lint/format, diff 공백 검사 통과. 브라우저에서 ⌘+Enter 등록 후 입력 초기화, 탭 영역 안 버튼 정렬, 제거된 링크, 사이드바 중간 너비, 이전 라이브러리 화면, 지연 이동 시 중앙 로딩/문구 순환/이동 후 제거 확인. 확인한 흐름의 pageerror 없음. 전체 테스트·production build·실제 백엔드 E2E는 이번 UI 수정에서 재실행하지 않았다.
- 커밋: `0ada7bc` 코멘트, `a17e683` 편집 탭/카테고리, `4ae377c` 사이드바, `2114419` 로딩, `f860cad` 라이브러리. localhost:3000 유지, push하지 않았다. 작업 시작 때 존재한 사용자 변경은 별도 보존했다.

## 2026-12-08 편집 UI·로딩·문서 라이브러리 정리

- 사용자가 수정한 이탈 안내 제목/설명을 유지하고 닫기(왼쪽)/그만두기(오른쪽, 포인트 색)로 정리했다. 팝업 폭 380px, 사방 패딩 28px, 0.2초 탄성 등장과 reduced-motion을 적용했다.
- 리뷰어/참조자 선택을 추가 버튼 왼쪽의 팝오버로 전환했다. 닫힘 애니메이션 중 선택 종류를 고정해 Esc 때 참조자 내용이 잠시 나타나는 문제를 없앴다. 모바일에서는 화면 경계에 맞춰 위치를 조절한다. 편집 툴바 상단 여백, 우측 탭/패딩, 내 템플릿·즐겨찾기 선택 배경을 정리했다. 텍스트를 받지 않는 블록 삽입 뒤에는 빈 문단에 커서를 두어 BlockNote 경고를 방지한다.
- 공용 스켈레톤과 라우트 로딩 경계를 추가하고 데이터 로딩 문구를 스켈레톤으로 교체했다. 이동이 900ms 이상 걸리면 GSAP 로딩 표시와 오목이/바둑이 문구가 나타나며 2.4초마다 바뀐다. 이동 완료 또는 미저장 이탈 차단 때 표시를 해제한다. 오류·로그인 안내와 제출 동작 상태는 유지한다.
- 부서 템플릿/블록 페이지를 문서 헤더·카드 갤러리·우측 BlockNote 미리보기로 통일했다. 검색, 필터, 즐겨찾기, 사용자 양식 편집과 문서 생성 기능은 유지한다.
- 검증: typecheck·변경 파일 lint/format 통과, Vitest 39파일 164개 통과. 데스크톱 브라우저에서 팝오버 위치/Esc/포커스 복귀, 필터 선택 색, 이탈 팝업 크기/패딩/애니메이션, 스크롤 후 툴바 상단 일치, 양식 사용, 지연 이동 문구 순환/종료를 확인했다. 600px에서 팝오버 경계와 닫힘, 블록 미리보기와 가로 넘침 없음도 확인했다. 확인한 흐름에서 console.error/pageerror 없음. production build·실제 백엔드 E2E는 미실행.
- 커밋: `c1f15a3` 편집 UI, `5da3322` 로딩, `2b52db4` 문서 라이브러리. localhost:3000 유지, push하지 않았다. 기존 사용자 변경 파일은 별도 보존했다.

## 2026-12-08 수동 저장·문서 라이브러리·교육 양식

- 사용자 결정으로 부서 문서 자동 저장을 제거했다. 제목·본문·개요·템플릿 변경은 로컬 편집 상태로 유지하고 저장 버튼에서 반영한다. 편집 종료·앱 링크 이동·뒤로가기·프리뷰 역할/부서 변경 때 “저장하지 않은 내용이 있습니다. 저장하시겠습니까?”와 계속 수정/저장하지 않고 나가기/저장 후 나가기를 제공한다. 저장 실패·유효하지 않은 제목은 이동을 막고 편집 상태를 유지한다. 새로고침·탭 닫기는 브라우저 제약상 기본 이탈 경고를 사용한다.
- BlockNote의 기본 placeholder와 겹치던 tokens.css 가상 요소를 제거했다. 수정/코멘트 패널은 동일한 400px·compact 340px 폭을 사용한다. 블록 선택은 고정 최소 높이의 아이콘·설명 카드와 스크롤 목록으로 정리했다. 문서 제목 스타일이 블록 내부 숫자 입력까지 적용되던 선택자 범위를 줄였다.
- 칸반 보드 아래 문서 메뉴와 템플릿/블록 하위 메뉴를 추가했다. `/departments/:key/documents/templates`, `/blocks`는 기존 라이브러리 UI를 재사용하며 선택 양식으로 부서 문서를 생성한다. 새 문서 모달도 빈 문서/공통+내 부서 양식을 지원한다. 대표 작성 금지는 유지한다.
- v8 템플릿 12종·교육 블록 11종을 `features/catalog/utils/educationSeed.ts`에 모았다. 서비스팀은 공통6+부서5, LAB팀은 공통6+부서1만 노출한다. 기존 게임사 시드는 활성 목록에서 제외하고 이전 ID의 본문 복원 경로를 유지한다. 학습자 예시는 익명 ID, 평가 기준은 미정이며 대시보드 자동 연동은 없다. 진도율·점수는 0~100 수동 입력 블록이다. 실제 DB 시드는 이번 화면 작업 범위 밖이다.
- 검증: typecheck·변경 범위 lint·format 통과, Vitest 39파일 164개 통과. 수동 저장/폐기/복원, 이탈 확인과 뒤로가기, 잘못된 제목의 저장 차단, 역할 전환 보호, 1600/1300 패널 폭 일치, 600px 블록 삽입·가로 넘침 없음, 양식 부서 필터·문서 생성·직접 URL 진입을 브라우저로 확인했다. BlockNote placeholder는 한 번만 표시된다.
- 개발 서버가 이전 SSR 모듈을 사용해 템플릿 개수 12→11 hydration 오류를 재현했다. 서버 재시작 후 SSR/클라이언트 일치 및 확인 흐름의 console.error/pageerror 없음. production build·실제 백엔드 E2E는 미실행.
- 커밋: `8f55560` 수동 저장/이탈 보호/레이아웃, `237b451` 교육 양식/문서 메뉴. localhost:3000 유지, push하지 않았다. 작업 시작 시 사용자 변경 파일은 보존했다.

## 2026-12-08 기존 문서 뷰어·작성 화면 복원

- 사용자 피드백으로 새 보고서 표지·본문 구분선·푸터를 제거했다. 기존 DocumentReadLayout/Stage/Paper, 코멘트 패널과 Workspace 편집 용지·툴바를 재사용한다. 본문은 읽기·쓰기 모두 기존 BlockNote이며 용지 라운드는 12px이다.
- 수정 화면 우측에 개요·템플릿·블록을 연결했다. 기존 양식 검색·필터·즐겨찾기·내 템플릿·호버 미리보기와 적용 확인, 커서 위치 블록 삽입을 재사용한다. 개요의 우선순위·리뷰어·참조자, 적용 양식과 BlockNote 본문은 기존 프리뷰 저장 경계에서 자동 저장한다.
- 뷰어 코멘트·작성자 답글을 기존 컴포넌트로 연결했다. 부서 화면은 사이드바 역할을 사용하고 댓글 패널 안의 별도 역할 전환은 숨긴다. 대표는 열람만 가능하다. 기존 문서 화면의 역할 프리뷰는 유지한다.
- 검증: typecheck·변경 범위 lint·format 통과, Vitest 38파일 161개 통과. 브라우저에서 양식 취소/적용·체크리스트 삽입·제목/우선순위/리뷰어 저장·새로고침 복원, 코멘트/답글 저장과 대표 읽기 전용을 확인했다. 1600px/600px 화면 확인, 가로 넘침·pageerror 없음. 실제 백엔드 E2E와 production build는 이번 변경에서 실행하지 않았다.
- 구현 커밋 `381f496`. localhost:3000 유지, push하지 않았다. 사용자 작업 중이던 AppLayout·BoardLane·DepartmentBoard 및 기타 파일은 커밋에 포함하지 않았다.

## 2026-12-08 문서 뷰어 보고서 디자인

- 사용자 요청에 따라 부서/기존 칸반 카드의 호버 그림자를 제거했다. 보고함 카드도 그림자가 커지는 효과를 제거했다. 문서 카드·보고함 패널·뷰어·관련 모달은 12px 라운드로 맞췄다. 사용자가 작업한 AppLayout/BoardLane/칸반 배치 변경은 보존하고 별도 커밋에 포함하지 않았다.
- 문서 뷰어에 독립 DocumentReportHeader를 추가했다. 종이 톤 표지, 큰 제목, 상태, 작성 부서·작성자·수정일·유형을 배치하고 본문·반려 사유·내부 문서 푸터를 분리했다. 업무 상태·권한·자동 저장 로직은 변경하지 않았다.
- 확인: 전체 typecheck 및 변경 컴포넌트 lint 통과, 변경 파일 format 적용. 브라우저에서 카드 호버 전후 투명한 0px 그림자(보이는 그림자 없음), 보고서 패널 12px 라운드, 제목 수정→자동 저장→편집 마치기, 600px 가로 넘침 없음과 pageerror 없음을 확인했다. 단위 테스트/production build는 스타일 변경이라 다시 실행하지 않았다.
- 커밋: `388b1c2` 카드/라운드, `2389c19` 보고서 뷰어. 서버 localhost:3000 유지, push하지 않았다.

## 2026-12-08 칸반 상태·자동 저장·대표 보고함 변경

- 사용자 최신 결정으로 부서 칸반을 작성·검토·확정·반려 4열로 변경했다. 작성/반려에서 검토 요청, 팀장은 검토 문서를 확정하거나 사유와 함께 반려한다. 반려는 독립 상태이며 카드와 뷰어에 사유를 표시한다. 기존 5단계 프리뷰 데이터는 새 상태로 해석해 보존한다. 기획서 v8의 이전 5단계 설명보다 이번 사용자 결정을 우선한다.
- 편집은 기존 Zustand 저장소에 즉시 자동 저장하며 별도 저장/취소 대신 자동 저장 안내·편집 마치기를 제공한다. 유효하지 않은 제목이나 저장 실패는 안내하고 초안을 유지한다. 실제 API 자동 저장은 후속 백엔드 연동 대상이다.
- 대표는 칸반 대신 확정 문서 전용 보고함 그리드를 본다. 종이 톤 표지·큰 제목·작성자/부서·수정일로 보고서 카드를 강조했다. 검색/종류/작성자 필터는 유지한다.
- 새 문서 버튼을 검색·필터 행 맨 오른쪽으로 정렬했다. 화면에서 함께 수정한 제목 여백과 필터 배치를 유지한다.
- 검증: 상태·이전 데이터 호환 테스트 포함 전체 38파일 161개 통과. 자동 저장 후 새로고침 복원, 검토 요청·반려 사유의 반려 칸 표시, 대표에게 칸반 열 없이 확정 카드만 표시, 600px 가로 넘침 없음과 pageerror 없음을 브라우저에서 확인했다. 마지막 버튼 정렬은 단순 레이아웃 수정이다. 실제 백엔드 E2E와 production build는 미실행.
- 주요 커밋: `b0a627a` 상태·자동 저장, `1ac6d30` 대표 보고함. 서버 localhost:3000 실행 유지, push하지 않았다.

## 2026-12-08 v8 부서 칸반 화면 구현

- 화면 우선 → 사용자 수정 → 페이지별 백엔드 구현 순서에 따라 `/departments/service/board`, `/departments/lab/board`의 준비 중 화면을 구현했다. 기존 칸반의 열·카드 스타일을 재사용하고 칸 간격을 12px로 축소했다. 기존 `/spaces/.../board`도 동일 간격을 적용했다.
- v8의 작성중·작성완료·검토대기·검토중·확정 5열, 제목/작성자 검색, 문서 종류·작성자 필터, 열 접기, 제목순 정렬, 결과 없음, 새 문서 생성 지원. 부서/역할 전환은 기존 사이드바 프리뷰 메뉴를 사용한다.
- 카드 클릭은 `/documents/:id` 읽기 뷰어로 연결한다. 기존 BlockNote로 수정·저장·취소, 작성 완료·제출, 팀장 열람 시 검토중 전환, 승인·사유 포함 반려를 연결했다. 대표는 확정 문서만 조회하며 생성/수정/승인 버튼이 없다. 정형 문서는 읽기 전용이다.
- 프리뷰 데이터·Zod 스키마·조회/수정 경계·권한 순수 함수·화면을 department 도메인에 분리했다. 저장은 기존 Zustand persist 어댑터를 사용하며 백엔드/DB/공개 API 계약은 변경하지 않았다. 실제 사용자 권한 검사·승인 이력·동시성 처리는 후속 백엔드 작업이다. 기존 프리뷰 작성자는 역할별 고정 예시다.
- 미저장 변경은 취소/화면 링크 이동/브라우저 닫기에서 확인한다. 브라우저 뒤로가기 등 전체 탐색 차단과 정형 보고서 전용 본문 디자인은 후속 뷰어 작업에서 보완한다.
- 검증: 전체 typecheck 통과, department lint 경고 0, 변경 범위 format 통과, 전체 Vitest 38파일 156개 통과. 브라우저에서 검색/초기화/접기, 직원 제출→팀장 반려→재제출→승인, 대표 조회 범위, 새 문서 생성→BlockNote 수정→저장→새로고침 후 복원 확인. 600px 페이지 가로 넘침 없음, 확인 흐름의 pageerror 없음. production build와 실제 백엔드 E2E는 이번 작업에서 실행하지 않았다.
- 커밋: `366821f` 데이터·규칙·간격, `013603e` 화면·뷰어·권한 테스트. 서버는 기존 localhost:3000 개발 서버를 사용해 실행 상태를 유지한다. push하지 않았다.

## 2026-12-08 papers_web 기반 공사 최종 정리

사용자 요청에 따라 남은 Zustand persist, Query/mutation, Zod, 컴포넌트·스타일 정리를 진행하고 최종 검사를 실행했다. **[완료 목록·측정·검증 범위](design/2026-12-08-web-foundation-completion.md)**가 최신 기준이다. 아래의 진행 중/검증 보류 기록은 당시 상태를 보존한 것이다.

- CSS는 tokens.css 1개(810줄), JSX 기존 pb-* 클래스 0개, 300줄 초과 컴포넌트 0개. 로컬 폼 상태·프리뷰 및 외부 라이브러리 CSS 연동은 보존.
- typecheck/lint/format/build 통과, Vitest 37개 파일 152개 통과. production에서 mock 응답으로 27개 경로를 두 폭에서 로딩 확인했다. 실제 백엔드 통합·전 화면 전수 시각 검증과 독립 검증은 미실행이다.
- 작업별 커밋을 남겼으며 push/PR/merge는 하지 않았다. backend/contracts/공통 하네스는 수정하지 않았다.

## 2026-12-08 papers_web 기반 공사 (`refactor/fullstack/web-foundation`, 진행 중)

- **선호 저장 큐 정리:** Provider의 저장 로직을 account/hooks/usePreferencesQueue로 분리했다. 조회→권한 필터→버전 포함 PATCH→캐시 반영 전체를 직렬 mutation으로 처리하며 Promise<boolean> 계약과 실패 후 다음 작업 진행을 유지한다. 실행 전·조회 후·응답 후 세션 사용자를 확인하고, 큐 등록 당시 사용자/캐시 키를 유지해 계정 전환 시 이전 결과와 오류를 새 계정에 반영하지 않는다. 자동 재시도 및 검증은 하지 않았다.

- **일괄 초대 정리:** 구성원 초대창/온보딩 화면이 useInvitationBatch를 공유한다. 순차 전송·성공 즉시 링크 기록·완료 이메일 건너뛰기·첫 실패에서 중단을 유지하고 자동 재시도를 끈다. 동시 제출은 ref 잠금, 전송 표시는 mutation 상태로 관리한다. 미리보기 저장은 별도 mutation으로 분리했다. 검증 보류.

- **가입 복구 정리:** 가입 제출은 useSignupState의 mutation, 불확실 응답 복구는 auth/api/registration으로 분리했다. 가입 POST 자동 재시도 없이 인증된 이메일 일치 여부로만 복구하며, 정상/복구 성공의 초안·비밀번호 정리를 통합했다. 중복 제출 잠금과 mutation 자격증명 정리를 추가했다. 기존 companySignup 복구 API는 유지한다. 사용자 지시로 검증 보류.

- **mutation 후속 정리:** 로그인·초대함 수락·연결형 구성원 변경·워크스페이스 작업 실행의 busy 상태를 TanStack mutation으로 옮겼다. 구성원 변경은 사용자별 목록 키를 무효화하고, 초대함은 수락 편지를 유지한 뒤 목록을 무효화한다. 공통 useApiMutation은 비동기 onSuccess까지 기다린다. 워크스페이스의 중복 실행 잠금·미저장 초안·권한 오류 처리는 유지했다. 가입/관리자 초대/일괄 초대의 복구 및 부분 성공 상태, 선호 저장 큐와 일부 온보딩 busy 상태는 추가 통합 대상으로 남는다. 검사 일체 보류.

- **API 전송 계층 정리:** 인증·이메일 인증·회사 생성·초대·멤버 변경·부서 생성·알림 읽음을 각 도메인의 api로 모았다. 사용 응답에 Zod 스키마를 연결하고 연결형 워크스페이스의 커서 조회에도 스키마를 전달한다. 새/기존 양식의 POST/PATCH 구분, 초대 부분 성공, 가입 복구 및 회사 생성 requestId는 유지한다. mutation 상태 통합은 후속 묶음이며 검증은 사용자 요청으로 보류했다.

- **API 조회/설정 표준화:** 세션·권한·부서·구성원·프로필·선호·알림 응답 스키마를 추가하고 공용 전송 타입을 스키마에서 추론하도록 변경했다. useProductResources의 as T 목록 캐스팅을 제거하고 스키마 기반 단건/커서 Query 옵션을 사용한다. 설정 조회/저장/삭제·선호 저장 요청은 account/api로 이동했으며 기존 캐시 키/저장 큐/권한 상실 처리와 폼 상태는 유지한다. 검증 보류.

- **마커/중복 레시피 정리:** pb-* 스타일 레시피 키를 역할 이름으로 정리하고 문맥 의존성이 없는 마커는 DOM 클래스에서 제거했다. 공통 resolveStyles로 유틸리티 중복을 제거하고, 해당 도메인 레시피를 사용하지 않는 정적 className의 불필요한 래퍼 호출을 없앴다. 저장소 키·디자인 토큰 및 Driver.js 외부 클래스는 호환성을 위해 유지한다. 색상 피커의 오래된 래퍼 선택자를 실제 data-space-color-picker 경계로 연결했다. 검증 보류.

- **marketing/company/shared 구현:** 공개 셸·소개 섹션·요금제·문의 폼을 분해했다. marketing.css/marketing-pages.css/contact.css/public.css와 invitation.css를 삭제했다. FAQ 펼침은 공용 Disclosure, 장식 부유·404 등장·초대 알람은 공용 Motion/GSAP로 이동했다. ConnectedWorkspace는 사이드바/본문, Account는 별도 폼으로 추가 분리했다. workspace/department model을 hooks/utils/__fixtures__로 정리하고 앱 의존성 공급자인 ProductProvider를 providers로 이동했다.
- **현재 CSS 상태:** src/styles에는 tokens.css만 남는다. 앱 전용 전역 규칙은 Tailwind로 이전했으며 tokens에는 토큰·기본 규칙·BlockNote/Driver.js 연동 규칙을 유지한다. 문맥 선택자용 의미 클래스는 유지한다. pb-* 레시피 마커와 중복 유틸리티 확장은 후속 정리했으며, 유사 화면의 공용 컴포넌트 추출까지 모두 완료한 것으로 보지 않는다.
- **검증 상태:** 이번 도메인 전환 전체에 대해 typecheck/lint/test/format/build/브라우저 비교는 사용자 지시로 보류했다. 커밋은 구현 체크포인트이며 검증 통과 표시가 아니다. 기존 API 요청을 보존한 영역의 API/Zod/mutation 통일, 전역 CSS에서 유틸리티로 옮기며 달라질 수 있는 우선순위, 반응형·GSAP·접근성은 후속 확인 대상이다.

- **auth 구현:** 계정 폼·상태 훅, 관리자 등록 단계·확인창·단계 번호를 분리했다. 이메일 인증 페이지 본문은 feature로 이동했다. auth.css/administrator-setup.css를 제거하고 인증번호·성공 표시·단계 효과를 ref 기반 공용 Motion/GSAP로 옮겼다. model 파일은 hooks/utils로 이동했다. 기존 인증 요청 흐름과 권한 분기를 유지했으며 전체 API/Zod 표준화는 후속 데이터 계층 작업이다. 검증 보류.

- **assistant 구현:** 오목이 프리뷰 대화·추천 작업 영역과 상태 훅을 분리했다. omok.css/omok-chat.css를 삭제하고 대기 카드 효과는 ref 기반 GSAP 공용 PulsePlaceholder로 이전했다. 기존 오목이 대기/프로필 GSAP는 유지했다. 검증 보류.

- **search 구현:** 검색 상태 훅·결과 화면·알림 화면·하이라이트·프리뷰 fixture를 분리하고 discovery.css를 삭제했다. 키보드 탐색과 서버/프리뷰 분기는 유지했다. 검증 보류.

- **catalog/editor/spaces 정리:** library.css 삭제, 라이브러리 저장·삭제를 API/Zod/mutation으로 이동. 공용 FavoriteStar의 GSAP 효과로 갤러리·미리보기 즐겨찾기를 통합했다. catalog/editor/spaces model은 hooks/utils/__fixtures__로 이동했다. 편집기 속성·라이브러리 탐색·사람 선택, 공간 생성 폼 분리를 유지하며 관련 import를 갱신했다. 검증 보류.

- **members/account 구현:** 구성원 조직도·명단·권한 대화상자와 계정 설정의 신원 카드·설정 폼·삭제 대화상자를 분리했다. 화면 상태/긴 제출 핸들러를 hooks로 이동하고 서버 설정·구성원 변경의 대기 상태는 mutation으로 연결했다. management.css와 directory.css를 삭제하고 두 도메인이 공유하는 Tailwind 규칙을 common/ManagementStyles로 이동했다. 프리뷰와 기존 권한 분기는 유지한다. 검증 보류. 나머지 API 응답 스키마·mutation 통일은 후속 데이터 계층 정리가 필요하다.

- **reports 구현:** 목록·주차 비교·상세·주 선택을 분리하고 프리뷰 상태를 usePreviewReports, 샘플 지표를 **fixtures**, 라벨/PDF 처리를 utils로 이동했다. reports.css를 정적 Tailwind 레시피로 이전해 삭제했다. 실제 분석 서비스 미연결 안내 및 프리뷰 저장 동작은 유지했다. 사용자 지시로 검증 보류.

- **4단계 home (구현 반영, 검증 보류)**
  - AppFrame을 셸·사이드바·프로필 메뉴·모바일 메뉴와 상태 훅으로 분해했다. Dashboard는 최근 문서·바로가기·공간 폴더 카드로, CalendarPage는 월 달력·선택일 상세·일정 대화상자로 나눴다.
  - 공용 `AppLayout`, `SpaceAvatar`, `ActionTooltip`, `LoadingState`를 분리하고 기존 여러 도메인 사용처를 연결했다. 도메인 내부 부품도 다른 도메인에서 재사용되면 공용으로 승격한다는 기준을 폴더 규칙에 기록했다.
  - 홈 작은 달력과 전체 캘린더의 데이터 소스를 `useCalendarEvents`로 공유했다. 일정 입력/응답 Zod 스키마·API 계층, 일정 변경과 로그아웃 mutation 훅을 추가했다.
  - home의 model을 hooks/utils/__fixtures__로 나누고 오목이 채팅·프로필·공간 선택 컴포넌트는 assistant로 이동했다. 프리뷰 데이터를 유지했다.
  - `home.css`, `home-v3.css`, `calendar.css`를 삭제했다. 앱 소유 스타일은 정적 Tailwind 레시피와 공용 레이아웃으로 이전했다. 상태/문맥 선택자용 의미 클래스 일부는 유지하며, 레시피 공유를 기능 공용화 완료로 취급하지 않는다. Driver.js 외부 DOM 규칙과 전역 커서만 tokens.css에 남겼다.
  - 폴더 펼침·로딩은 GSAP, Radix 메뉴 열림은 tw-animate로 처리했다. 셸 Main의 상태 마커를 data-content-workspace로 분리하여 Surface의 data-workspace와 충돌하지 않게 했다.
  - 사용자의 지시로 typecheck/lint/test/format/build/브라우저 비교는 실행하지 않았다. CSS 우선순위·반응형·포털·GSAP 정리·일정 저장/삭제·로그아웃 및 기존 테스트의 이전 import/선택자는 추후 검증 대상이다. 커밋·push하지 않았다.

- **공유 editor/workspace CSS 전환 (구현 반영, 검증 보류)**
  - 사용자 추가 지시에 따라 `editor.css`, `workspace.css`를 삭제하고 `tokens.css`의 두 import를 제거했다. CSS 파일은 18개이며, 나머지는 다른 도메인의 후속 전환 대상이다.
  - 편집기 레이아웃·사람 선택·템플릿/블록 선택·BlockNote 사용자 정의 블록을 `EditorLayout*`, `EditorPeople`, `EditorLibrary*`, `EditorBlocks`의 Tailwind 부품으로 옮겼다.
  - 공통 필드·카드·패널·갤러리·프로필·보고서 영역을 `WorkspacePrimitives*`, `WorkspaceGallery`, `WorkspacePeople`로 옮기고 해당 사용처를 연결했다. Radix Slot을 사용해 실제 DOM 구조와 ref 전달을 유지하며 목록 key는 가장 바깥 부품에 전달한다.
  - `Surface`에 전역 CSS 클래스 대신 `data-workspace`와 Tailwind 기본 스타일을 적용했다. 남은 도메인 CSS의 스코프도 이 마커로 연결했다. 사용자 정의 에디터 블록은 `data-editor-block`·`data-tone`·`data-ratio`를 사용한다.
  - BlockNote가 만드는 본문·표·드래그 핸들·사이드 메뉴 규칙만 `tokens.css`에 유지했다. 미사용 이전 부품의 CSS와 소비되지 않는 생성 부품은 제거했다. 기존 우선순위가 필요했던 important 규칙 일부는 유틸리티로 이전했으며 전체 제거를 완료했다고 보지 않는다.
  - 이 기록은 구현 범위이며 화면 동일성 확인 결과가 아니다. 사용자의 검증 보류 지시에 따라 typecheck/lint/test/format/build 및 브라우저 비교를 실행하지 않았다. 반응형 경계, 다른 도메인 CSS와의 우선순위, 편집기 포털·키보드 조작·저장 흐름 검증은 후속 작업이다. 커밋·push하지 않았다.

- **4단계 documents (구현 반영, 검증 보류)**
  - Documents의 프리뷰 상태를 `usePreviewDocument`로 옮기고 헤더·본문·확인창을 분리했다. 서버 문서는 컨테이너·읽기·쓰기·사이드바·확인창·안내로 나눴다. 기존 ConnectedDocument도 사이드바를 분리하고 유지했다.
  - DocumentView의 상태와 코멘트 작성 로직을 훅으로 분리했다. 조회 레이아웃·상태 배지·종이 카드 등은 `DocumentReadLayout.tsx`의 공용 Tailwind 컴포넌트로 사용한다.
  - `doc-view.css`, `server-document.css`를 삭제했다. BlockNote가 생성하는 본문 DOM의 조회 전용 규칙만 `tokens.css`에 남겼다. 전용 CSS 2개가 줄어 CSS 파일은 20개다.
  - documents의 `model/`을 없애고 `hooks/`, `utils/`, `api/`, `schemas/`, `__fixtures__/`로 분리했다. 샘플·프리뷰 경로와 데이터는 보존했다.
  - 문서 생성·저장·상태 변경·삭제와 코멘트 등록은 `useApiMutation`을 사용한다. 문서 응답·입력·코멘트·이력 스키마와 사용자별 `documentQuery`를 추가했다. BlockNote 블록은 외곽 구조를 검사하고 내부 props/content의 상세 해석은 BlockNote에 맡긴다.
  - 공유 `useConnectedWorkspace`의 잠금·초안 복구·충돌 안내와 목록 갱신 흐름은 유지했다. 이 훅의 전체 조회 상태 전환은 workspace 단계의 후속 작업이다.
  - **남은 스타일:** 작성 툴바·사람 선택·템플릿/블록 사이드바가 공유하는 `editor.css`, `workspace.css`, `library.css` 및 작성 화면의 기존 클래스는 남아 있다. 지시서 §4 마지막 공유 CSS 단계에서 소비하는 editor/catalog 컴포넌트와 함께 이전한다. documents 전용 CSS 삭제를 전체 편집기 CSS 이전 완료로 해석하지 않는다.
  - **사용자 지시로 검증 보류:** typecheck·lint·test·format·build·브라우저 비교를 이번 변경에 실행하지 않았다. 기존 Board의 145개 테스트 통과는 이 변경의 검증 결과가 아니다. 응답 스키마·쿼리 무효화·저장 실패·코멘트 중복 방지·반응형 및 계산 스타일 비교가 남아 있다. 테스트 fixture/선택자만 구조에 맞게 조정했다.

- v7 화면 작업을 멈추고 웹 기반 공사를 시작했다. 기준은 팀장 지시서 `papers_web_refactor_plan.md`이고 결정은 [ADR](adr/ADR-20261208-web-foundation.md)에 있다. 멈춘 v7 작업은 로컬 커밋 `c82086f`(`feat/fullstack/v7-department-docs`)로 보존했다. 옛 `apps/web` 경로 기준이라 나중에 새 구조로 옮겨야 한다.
- **0단계**: 측정 스크립트 `apps/papers_web/scripts/refactor-metrics.mjs`를 추가하고 기준값을 측정했다. CSS 30개 20,096줄, 300줄 초과 컴포넌트 21개, useMutation 0.
- **1단계**: `api()` 응답 스키마 검증(Zod)과 `privateQueryOptions`, `useApiMutation`, 토스트 스토어를 추가했다.
- **2단계**: 저장소 직접 접근을 `store/preview-store.ts` 한 곳으로 모았다. 가입 초안 Context는 Zustand 메모리 스토어로 바꿨다(비밀번호가 있어 persist하지 않는다). 프리뷰 키 형식과 저장 실패 안내를 유지하려고 `persist` 대신 vanilla store를 썼다.
- **3단계**: 작은 CSS 3개(report-announcement, account-settings, space-appearance)와 공통 컴포넌트 OptionSelect·TextLink·Checkbox를 Tailwind로 옮겼다. 그 과정에서 [표준 절차](design/2026-12-08-css-to-tailwind-procedure.md)를 정했다. 기준 커밋(05f37e8)과 화면을 비교한 결과 픽셀 차이는 0이다. 계정 설정은 가짜 identity 응답으로 비교했다. server-document.css와 AuthLayout·FormField는 다른 CSS와 얽혀 있어 4단계로 미뤘다.
- 단계마다 typecheck·lint·test·format을 실행했다(이 공사 한정 예외). 마지막 결과는 test 31개 파일 121개 통과다. format 실패는 기존 `apps/papers_web/README.md` 1건뿐이다.
- **3단계 보정**: Tailwind `max-*`는 `width < N`이라 경계 폭(700·1440 등)에서 원본과 달랐다. 브레이크포인트를 +1px로 맞췄다. ReportAnnouncement의 글자 크기·색 오변환도 고쳤다. 이때부터 검증은 픽셀 비교에 더해, 페이지 모든 요소의 계산 스타일을 기준과 비교한다.
- **폴더 규칙**: [폴더 구조 규칙](design/2026-12-08-web-folder-structure.md)을 정했다(지시서 §3 + 팀장 결정: `features/<domain>/utils`, `src/store`, `src/lib/motion`). 모션은 GSAP와 tw-animate로 하고 motion.css도 없앤다(ADR 결정 6).
- **4단계 company**
  - CompanyBoard(1,193줄)를 컨테이너와 화면 컴포넌트 7개로 나눴다(모두 300줄 이하).
  - 조회는 Zod 스키마와 queryOptions, 쓰기는 `useApiMutation`으로 바꿨다. 두 커서 목록은 `followCursor`로 이어 받는다.
  - 회사 만들기·관리자 초대 수락의 쓰기도 `useApiMutation`으로 바꾸고, company-management.css를 삭제했다.
  - 등장 효과는 GSAP `useEnter`로 옮겼다. `model/`은 `utils/`로 옮겼다.
  - 기준과 비교한 결과 목록·빈 목록·대화상자 6종·회사 만들기·초대 수락(가짜 identity 응답, 경계 폭 포함)에서 계산 스타일 차이가 0이다.
  - 동작 차이(지시서 2.3의 의도):
    - 성공 안내가 화면 안 문단에서 토스트로 바뀌었다.
    - 대화상자 뒤 페이지 경고에 쓰기 오류가 함께 뜨던 것을 없앴다.
    - 409는 대화상자를 닫고 토스트로 알린다.
- **motion.css 삭제**
  - 등장 효과는 GSAP(`lib/motion/use-enter.ts`, `springEase`)로 옮겼다.
  - Dialog·DropdownMenu 열림 효과는 tw-animate 유틸리티로 옮기고, 원래 값(배율·이동·0.35s/0.25s·스프링)을 그대로 썼다.
  - 전역 전환, BlockNote 팝오버, reduced-motion 스크롤 규칙은 tokens.css로, `.pageHelpButton`은 PageHelp 컴포넌트로 옮겼다.
  - 정적 계산 스타일 비교는 차이 0이고, 움직임 허용 상태의 열림 애니메이션 값도 같다.
- **ui import 통합**: shadcn 15개 모듈을 `components/ui/index.ts`에서 export하고 사용처는 `@/components/ui`로 통합했다(`8db78eb`).
- **미사용 CSS 정리**: import가 없는 dashboard.css·pricing.css를 삭제하고 9개 CSS 파일에서 사용되지 않는 선택자를 제거했다. 직전 커밋(`8db78eb`) 25개 18,998줄 → 23개 16,679줄이다(측정 스크립트 기준). 이전 대화의 19,051줄은 재측정값으로 정정한다. 남은 CSS는 화면별 Tailwind 전환 대상이다.
  - 이전 세션의 29개 경로 × 2개 폭(1300·600px) 비교 자료를 재분석했다. 최초 비교에서 문서 두 경로의 로딩 시점 차이가 있었고, 4초 대기한 재촬영 자료에서는 두 경로 모두 차이 0이다. 다른 27개 경로도 차이 0이다. 이번 인계 세션에서 브라우저를 새로 촬영한 것은 아니다.
  - 인계 후 typecheck·lint 재실행 통과, test 32개 파일 133개 통과. format은 기존 README.md 1건만 실패했다.
  - 미리보기·mock 및 미사용 컴포넌트는 삭제하지 않았다. 자세한 다음 작업과 비교 도구 위치는 [인계 문서](design/2026-12-08-web-foundation-handoff.md)에 있다.
- **4단계 Board**
  - Board 648줄 → 106줄. 필터·열·카드·메뉴·이동 대화상자와 상태 훅·순수 함수로 분리했다. Board 도메인의 화면 파일은 모두 300줄 이하다.
  - board.css를 삭제했다. 보드 외곽 스타일도 `Workspace`의 선택적 `className`으로 전달하므로 다른 CSS로 옮겨 쌓지 않았다. `boardLanes` 클래스는 알아보기 가이드의 대상 식별용으로만 남겼다.
  - 카드 hover·드래그 변환은 공통 GSAP `useCardMotion`으로 옮겼다. 움직임 줄이기·언마운트 시 이벤트와 tween을 정리하고, 드래그 종료·화면 이탈 때 전역 커서를 복구한다.
  - `model/boardReference.ts`는 `__fixtures__/`로 옮겼다. 샘플 데이터는 유지했다. 문서 목록·세션은 기존 공용 ProductProvider에서 계속 제공한다.
  - 서버 상태 변경은 `api/move.ts`·Zod·`useServerMove`/`useApiMutation`으로 옮겼다. 변경 직전 조회는 사용자별 queryOptions로 검증하며 버전 필드만 담는 캐시가 에디터의 전체 문서 캐시를 덮지 않도록 키를 분리했다. 성공 후 private 쿼리를 무효화한다.
  - 버전 확인 → 필요 시 리뷰어 저장 → 반환된 버전으로 상태 변경 순서를 유지했다. 부분 성공 시 저장된 버전과 안내를 보존한다. 의도한 동작 차이: 409 충돌은 대화상자를 닫고 토스트로 알리며 목록을 재조회한다. 자동 재시도·덮어쓰기는 하지 않는다.
  - typecheck·lint 통과, test 34개 파일 145개 통과. format은 기존 README.md 1건만 실패했다. 버전 충돌·부분 성공 후 재시도·사용자/전체 문서 캐시 격리·필터/이동 권한을 테스트했다. 실제 백엔드 연동 검사는 하지 않았다.
  - 브라우저: 검색·빈 결과·열 접기/펼치기·정렬·검토 요청·반려·새로고침 후 저장 상태·GSAP hover·reduced-motion·드래그/커서 복구 통과, page error 0. 기준 `05f37e8`과 기본 화면을 450·451·540·541·600·700·701·1300·1500·1501·1600px에서 비교해 계산 스타일 및 요소 위치·크기 차이 0을 확인했다. 로컬 비교 자료는 `/tmp/papers-board-final`, 상태별 자료는 `/tmp/papers-board-states2`다.
  - 접기·열 메뉴·카드 메뉴·검색 빈 결과·우선순위 필터 열림·검토 요청·반려 대화상자를 각각 1300·600px에서 비교한 14개 조합도 차이 0이다. 카드 메뉴가 열렸을 때 Radix의 배경 클릭 차단 중에도 기존 트리거의 pointer-events·hover가 유지되도록 옮겼다.
  - CSS 전체는 22개 16,250줄이다. 현재 서버가 응답하지 않아 Orca 터미널 `Papers Board 검증 서버`에서 3000 포트를 재시작했고, 기준 서버 3100은 유지했다.
- 다음: 4단계 documents. push·PR은 아직 하지 않았다. company 도메인의 InvitationInbox·InvitationLetter(invitation.css)는 아직 옮기지 않았다.

## 2026-12-08 학습 로그 대시보드: 공유용 페이지 완료, 저장소 화면 이식 전

- 계획과 결정 이력은 [Plan](design/2026-12-08-learning-dashboard-plan.md)(§7이 시간순 변경 기록), 데이터에서 찾은 사실은 [인사이트](research/2026-12-08-learning-log-insights.md), 만든 방법과 시행착오는 [작업 로그](research/2026-12-08-learning-dashboard-work-log.md)에 있다.
- 팀 공유용으로 Claude 아티팩트 페이지를 만들었다(링크가 있는 팀원만 열람). 실제 학습 로그 집계와 학습자 ID를 쓰며 원본 CSV는 올리지 않았다. 구성은 맨 위 학습자 선택(전체·개인), 핵심 발견 3줄, 학습 달력, 주별 완료 콘텐츠, 그 아래 코호트·요인·완료 직전·멈춘 지점·점수·히트맵·데이터 품질 카드, 학부모용 문서·CSV·통합본 창이다. 전체 화면과 학습자 화면은 같은 구성이다.
- 숫자 기준: 완료는 콘텐츠마다 처음 완료한 날에 한 번만 센다(완료 기록 수가 아니라 학습자·콘텐츠 쌍 수). 로그가 없는 날은 "수집된 로그 없음"으로 표시한다. 데이터셋에 학부모 동의 필드가 없어 "동의 정보 없음, 전송 전 LMS 확인 필요"로 둔다.
- 데이터 생성: 실데이터 생성 스크립트와 결과 파일은 저장소에 두지 않는다(2026-12-10 결정, 저장소 화면은 가짜 데이터만 사용).
- 저장소 화면(`/dashboard/learning`, `features/learning/components`, `styles/learning-dashboard.css`)은 오전에 만든 첫 구현 그대로다. 공유 페이지의 새 구성(학습자 선택, 학습 달력, 주별 완료, KPI 카드 없음)은 아직 옮기지 않았다. `model/preview.ts`에 가짜 학습자 5명과 가짜 CSV 행이 남아 있고 단위 테스트(`dashboard.test.ts`)도 첫 구현 기준이다. 디자인이 아직 바뀌는 중이라 확정 후 옮긴다.
- 실행한 것: 데이터 생성 스크립트 실행과 합계 검증(일별 완료 합 = 완료에 도달한 학습자·콘텐츠 쌍, 학습자별 합계 일관), 공유 페이지 스크립트를 가짜 DOM에서 실데이터로 돌려 오류 확인. 하지 않은 것: format·lint·typecheck·test·build 전체(`/check`로 별도), 브라우저에서 눈으로 확인, 저장소 화면의 로컬 실행. 로컬 서버에서 이 페이지가 멈추는 문제는 원인을 찾지 못했다.
- 주의: `apps/papers_web/AGENTS.md`는 `next dev`가 만드는 미추적 파일이라 그대로 뒀다. 커밋에 포함할지는 `/finish` 때 정한다.
- 12/15 덧붙임: 이 공유 페이지는 지금 팀에 공유되어 있지 않고 만든 사람만 열 수 있다(12/15 확인). PR #57 머지 뒤 삭제한다. 저장소 화면은 가짜 데이터만 쓴다.
- 12/15 덧붙임(2): 4차 `/verify` 지적(M1)에 따라 이 공유 페이지를 PR #57 머지 **전에** 삭제했다(사용자 결정 가안). 삭제 전 로컬 백업이 온라인 파일 5개와 sha256으로 같은 것을 확인했다. 백업은 저장소 밖에 있다.

## 2026-12-07 v7 화면 A묶음: 공통 기반 (`/seq`)

- [작업 목록](design/2026-12-07-v7-frontend-tasks.md)의 A1~A3을 구현했다. 범위는 화면뿐이며 API·DB·서버 연동은 없다.
- A1: 셸·홈·검색·계정·멤버·보고서·보드 등 v7 셸에서 닿는 화면의 "스페이스"를 "부서"로 바꿨다. `ASSISTANT_NAME`(`features/assistant/model/assistantName.ts`)은 임시값이다. 회사·스페이스 전용 화면(`company/`, `spaces/`, `ConnectedWorkspace`, `ServerSettings`, 인증·마케팅)과 e2e 스크립트의 문구는 그대로다.
- A2: `public/images/papers-logo.png`(원본, 수정 안 함)에서 모자 영역만 잘라 `papers-logo-mark.png`(647×400)와 `app/icon.png`·`favicon.ico`(모자 단독)를 만들었다. 5곳의 `bird-emblem.webp`를 교체했다. 워드마크는 `--pb-font-serif`(Noto Serif KR 우선, 웹폰트는 싣지 않음)다. 원본 PNG는 1.3MB이고 후광이 남아 있어 밝은 배경에서의 모습은 사람이 확인해야 한다.
- A3: `AppFrame` 셸을 부서·역할 기반으로 바꿨다. 사이드바는 `features/department/model/identity.ts`의 `navItems`가 정하고, 프리뷰 전환 스위처(`IdentitySwitcher`)로 부서·역할(CEO/LEAD/STAFF)을 바꾼다. 신원은 세션 저장소의 프리뷰 값이며 권한이 아니다. 새 메뉴 경로 4개(`/departments/[key]/board`, `/dashboard/learning`, `/ai-lab`, `/admin/users`)는 `ComingSoon` 자리표시다. 로그인 전에도 `ProductFrame`이 v7 셸을 보여 준다. 사용하지 않게 된 `features/workspace/components/Menu.tsx`를 삭제했다.
- 화면 단계에서는 백엔드 없이 모든 화면이 열린다. `ProductProvider`가 `NEXT_PUBLIC_API_MODE=server`가 아니면 프리뷰로 동작한다(`// DEFAULT:`). 서버 연동 작업에서 이 값을 켜거나 기본값을 바꾼다. 기존 provider 테스트는 서버 모드로 고정했고 화면 단계 기본값 테스트를 추가했다.
- 알려진 한계: 프리뷰 홈(`/preview/home`)은 바깥 셸의 `sample` 값이 적용되지 않아 우측 도구의 샘플 데이터가 달라질 수 있다. 기존 스페이스·회사 화면은 메뉴에서 빠져 URL로만 접근한다. 홈의 부서 카드(C7)와 칸반 본 화면은 다음 작업이다.
- 실행한 것: 새 단위 테스트(`features/department`, `features/assistant`) 11개와 변경 파일 prettier 서식 적용. format/lint/typecheck/build 전체 검사와 브라우저 확인은 하지 않았다(`/check`로 별도 실행).

## 2026-12-07 기획서 v7 채택 — 전환 준비

- [Papers 기획서 v7](../../../docs/product/Papers_기획서_v7.md)을 기준으로 삼는다. 아래 기록의 회사·스페이스·다중 관리자·정책 v1.3·v2 모델은 v7의 부서·3역할 모델로 대체될 예정이며, **아래 기록은 당시 상태를 보존한다.** 차이와 순서는 [v7 전환 현황](../../../docs/product/v7-transition.md).
- 이번 변경은 문서만이다. 소스·DB·API·인프라·보안 파일 변경과 검사 실행은 없다.
- 결정 대기: 전환 방식(기존 수정 또는 대체), `apps/lms` 담당·스택, 학습 로그·AI LAB 소유 서비스, ABSA 처리. 정해지기 전에는 구현을 시작하지 않는다.

## 2026-12-04 #131 2라운드 PASS·비차단 지적 반영

- Codex 재리뷰(`ctx_39162cd6e4bb`) PASS(Critical·High 0). 남은 Medium2·Low2를 반영했다: 전체 추가가 기존 참조자를 유지, 팀장이 아니게 된 리뷰어에게 확정·반려 숨김, 브라우저 검사의 참조자 2명 유지와 page error 단언.
- 반영 후 web test95·format·lint·typecheck·build, `check-server-editor.mjs` 통과. 이 반영분은 Codex 재리뷰를 받지 않았고 PR의 새 세션 `/verify`가 남아 있다.

## 2026-12-04 #131 PR 전 Codex 리뷰 1라운드 FAIL 반영

- Codex 리뷰(`ctx_05cba4e95dfc`) FAIL: High1(긴 제목이 상단 조작을 밀어냄)·Medium2(반려 실패 시 사유 초기화, 참조자 100명 초과 선택)·Low1(선택·저장 연결 미검증). 네 건 모두 반영했다.
- 반영 후 web test93·format·lint·typecheck·build, `check-server-editor.mjs` 통과. 긴 제목과 반려 사유 검사는 수정 전 빌드에서 실패를 확인했다. 101명 이상의 실제 구성원 화면은 만들지 않았고 선택 함수 단위 검사로 확인했다. [교훈](lessons/2026-12-04-real-route-design-parity.md)

## 2026-12-04 로그인 문서 화면을 디자인 에디터 구성으로 복구 (#131)

- 원인: #121부터 로그인 문서가 `/workspace`용 `ConnectedDocument`로 그려졌고 디자인 에디터는 샘플 화면에만 남았다. 오늘 변경 전 빌드와 현재 빌드의 문서 화면은 계산 스타일 차이 0건이었다.
- 로그인 문서를 `ServerDocumentEditor`로 바꿨다: 상단 경로·상태·저장·검토 요청, 종이 카드, 리뷰어·참조자 선택 창, 템플릿·블록 목록, 검토자 읽기 화면, 새 문서 시작 화면. 코멘트 영역은 `ServerComments`로 분리해 `/workspace`와 공유한다. 우선순위는 서버 항목이 없어 표시하지 않는다. API·DB 변경 없음.
- web test90·format·lint·typecheck·build 통과. 실제 로컬 서비스에서 Chrome 1728/1280/390: 새 문서 비저장 진입, 저장 유지, 블록·템플릿, 검토 요청→코멘트→반려→답글→재요청→확정, 초안 삭제, `/workspace` 저장 통과(page error 0). Safari/Firefox·화면낭독기·버전 충돌 UI 재현은 미확인이다.

## 2026-12-04 #122·#123 PR 전 Codex 리뷰 PASS·지적 반영

- Codex 리뷰(`ctx_8ad9e28e0fb0`) 1라운드 PASS(Critical·High 0). 유효한 Medium2·Low1을 반영했다: 대기 초대 상한 제거, 취소된 초대의 열린 편지 닫기·안내, 이메일 잠금 검사 보강. [교훈](lessons/2026-12-04-pending-list-snapshot.md)
- 반영 후 web test86·Identity test21, 두 단위 format·lint·typecheck·build, 초대 API 검사6그룹, Chrome의 취소·신규·기존·모션 줄이기·랜딩 흐름 통과. 반영분은 Codex 재리뷰를 받지 않았으며 PR의 새 세션 `/verify`가 남아 있다. 기존 회사 관리 회귀 검사는 반영 전에 실행했다.

## 2026-12-04 관리자 초대: 일반 가입과 홈 알림 수락 (#123)

- 초대 링크에서 계정이 없으면 일반 회원가입(이메일 고정·`인증완료`, 이름 직접 입력), 있으면 안내 후 로그인으로 보낸다. 수락은 홈의 초대 알림에서 하며 GSAP 편지 연출과 건너뛰기, 모션 줄이기 정적 화면을 제공한다. [ADR](adr/ADR-123-invitation-signup.md)
- Identity에 초대 토큰 가입, 링크 확인(claim), 대기 초대 조회·수락을 추가했다. DB 스키마 변경은 없다. 기존 토큰 수락 API는 유지한다. 계약 명세는 #124.
- web test81·Identity test21, 두 단위 format·lint·typecheck·build 통과. 실제 로컬 서비스에서 `check-admin-invite-signup.mjs` 5그룹과 기존 `check-company-administration.mjs` 통과. Chrome 1280·390에서 신규·기존·다른 계정·모션 줄이기 흐름 통과(page error 0). Safari/Firefox·화면낭독기·Gmail 실제 발송은 미검증, 팀원 초대는 범위 밖이다.

## 2026-12-04 로그인 전 홈 랜딩·회사 없는 계정의 빈 상태 (#122)

- 로그아웃이 확인된 `/`는 랜딩을, 로그인 상태의 `/`는 대시보드를 보여준다. 세션 확인 중에는 로딩 표시를 유지한다. 대시보드의 로그아웃은 `/`로 이동하고, 랜딩 로고도 `/`를 가리킨다. 모바일 랜딩에서 숨겨져 있던 `로그인` 링크를 표시한다.
- 회사가 없는 계정은 관리자 전용으로 판정하던 오류를 고쳤고 `회사 만들기`를 안내한다.
- web test76·format·lint·typecheck·build 통과. 실행 중인 Identity/Document와 Chrome 1280·390에서 랜딩→로그인, 가입·건너뛰기 후 홈, 로그아웃, 재로그인과 새로고침 중 랜딩 미노출을 확인했다(page error 0). Safari/Firefox·랜딩 서버 렌더링은 범위 밖이다.

## 2026-12-03 회사 관리 최종 재리뷰 PASS·PR 준비

- `8fd5214` 독립 Claude 재리뷰(`ctx_b83a91d309fc`) PASS, 모든 심각도 지적 0건. 잔여 Low2의 지연 조회 포커스와 목록 도착 전 이동/저장 잠금 해소를 확인했다.
- 리뷰어가 web format/lint/typecheck/test69, 지연3그룹, recovery·포커스 및 409 지연/실패/행 소멸, reduced-motion, 배경 폴링, 공간 조회503 재시도 경계를 직접 통과했다. build는 구현자 실행 결과이며 이번 독립 리뷰에서는 재실행하지 않았다.
- develop 대상 PR 준비. 최종 소스 이후 변경은 검증 결과 기록뿐이다. Gmail·운영 프록시·부하·Safari/Firefox·화면낭독기 등 기존 미검증 범위는 유지한다. 에이전트는 머지하지 않는다.

## 2026-12-03 회사 관리 재리뷰 PASS·잔여 Low2 보완

- `bbc5082` 독립 재리뷰(`ctx_0933e210dc39`)는 PASS: 이전 High3/Medium3/Low3 해소, 새 비차단 Low2 확인. 느린409 재조회 후 BODY 포커스와 첫 공간 조회 전 이동 팝업 빈 선택지를 추가 수정했다.
- 409는 재조회·busy 해제 후 팝업을 닫고 활성 요소로 복귀한다. 최초 공간 목록이 없으면 이동 열기/저장을 잠그며 대기 안내를 표시한다. 웹 format/lint/typecheck/test69/build, 지연3경로·기존 recovery·320px/포커스 검사 통과. 지연 검사는 수정 전 빌드에서 두 Low 모두 실패함을 먼저 확인했다.
- 최신 변경은 웹·검사·기록만, API/DB/인프라/보안 변경 없음. 웹3960 최신 빌드 실행, 기존 백엔드는 유지. 수정 커밋 후 독립 재리뷰 요청 예정이며 직전 PASS와 최신 수정의 검증 상태를 구분한다.

## 2026-12-03 회사 관리 독립 FAIL 후 권한·복구 수정

- `63a0fb0` 독립 리뷰 FAIL(High3/Medium3/Low3)을 수용해 스페이스 생성의 관리자 배정 우회, 새 회사 팀 생성 누락, 일반 사원 비활성화 누락을 수정했다. 팝업 조회 실패의 선택 보존/저장 차단, 409 후 최신 목록, ON 관리자 관리 UI, 초대 발송 제한·다른 로그인 계정 전환·대표 전용 링크도 보완했다.
- web69·Identity21 단위, 두 단위 format/lint/typecheck/build 통과. 실제 회사 관리API는 생성 우회 거부/사원 접근 회수·복구/재발송60초 대기를 포함해 통과, 기존 API14 및 rate-limit SQL3+HTTP1 통과. 실제 UI는 팀0 회사 첫 팀 생성·팀장 지정/상태 변경/ON 관리자 설정/다른 계정 로그아웃 후 신규 수락을 포함해6기능그룹+pageerror0. 조회 실패/409 복구 검사 통과, 선택 제거 음성 대조군 실패 확인.
- [검증 기록](research/2026-12-03-company-administration.md)에 실패했던 검사 가정과 최종 결과를 분리했다. 독립 재리뷰는 커밋 후 요청하며 아직 PASS가 아니다. Gmail 실제 수신·운영 부하·프록시·외부 서비스는 미검증, 새 DB 마이그레이션과 인프라·보안·공통 계약 변경 없음.

## 2026-12-03 승인안 구현: 선택적 회사 등록·다중 관리자·사원 권한

- 사용자 승인 설계에 따라 개인 가입→회사 등록/건너뛰기, 회사 생성권1회, 대표의 다중 이메일 초대, 초대 비밀번호 가입/기존 계정 로그인 수락, 관리자 업무 권한 ON/OFF, 사원 역할·공간 이동 UI와 API를 구현했다. 기존 회사 정책1은 유지한다. [검증 기록](research/2026-12-03-company-administration.md), [ADR](adr/ADR-27-company-owner-administration.md).
- web/Identity/Document/server format·lint·typecheck·build 및 단위105개 통과. 실제 회사 관리API7그룹, 기존API14시나리오, 실제 UI5기능그룹+pageerror0,320/390/1920px와 팝업 포커스를 확인했다. 커밋 후 독립 Claude 리뷰 요청 예정이며 독립 PASS를 의미하지 않는다.
- 웹3960·Identity4010·Document4020·개발메일함4030 실행. Gmail 실제 발송·운영 프록시/부하·외부 서비스는 미검증/후속이다. 인프라·보안·환경·공통 계약 파일은 이번 변경에서 수정하지 않았다.

## 2026-12-03 최신 회의 변경: 대표·다중 관리자·사원 권한

- 사용자가 이메일 로그인으로 재확정했다. 이메일당 회사 생성1개, 대표의 다중 관리자 이메일 초대(쉼표 뱃지), 초대 링크의 비밀번호/확인 가입, 대표의 관리자별 사원 권한 ON/OFF, 관리자의 일반 사원 스페이스 이동·팀장/팀원 변경이 최신 요구다.
- 현재 단일 role 구조로는 관리자+사원 겸임을 표현할 수 없어 관리 능력과 업무 역할을 분리하는 [DB/API·화면 설계](design/2026-12-03-owner-admin-employee-permissions.md)를 작성했다. **구체 DB/API 승인 전, 미구현**이다. 기존 계정 이메일 초대는 로그인 수락으로 처리하는 제안이며 비밀번호를 덮어쓰지 않는다.
- `_admin` 자동 생성/비밀번호 복제와 이전 회사별 별도 인증 주체 제안은 현재 구현 기준에서 제외한다. 개인 가입 후 회사 등록 건너뛰기·규모 입력은 유지한다. 대표의 최초 공간 생성 예외는 미승인으로 유지하며 관리자 관리보드는 공간 없이 접근하도록 설계했다.
- 이번 변경은 설계/상태 문서뿐이며 `git diff --check`로 확인한다. 소스·DB·API·인프라/보안/환경 파일 변경 및 실행 검사 재수행 없음. 마지막 UI 독립 PASS는 `fd46a88`이며 최신 권한 기능 완료를 뜻하지 않는다.

## 2026-12-03 관리자 단계 효과·포커스 독립 재리뷰 완료

- 구현 `fd46a88` 독립 리뷰 `ctx_89e50adefd80`는 **PASS, 모든 심각도 지적 0건**이다. 느린 상태 재조회가 사용자 포커스를 되가져오던 Low 해소를 확인했다.
- 리뷰어가 웹 format/lint/typecheck/test68, mock10그룹 및 지연 응답·요청 잠금·계정 전환·reduced-motion·320px 경계를 직접 통과했다. build·실제 API/Gmail/가입/rate-limit·layout5·Safari/Firefox·화면낭독기는 이번 리뷰에서 미실행이다. [상세 기록](research/2026-12-03-administrator-invitation-flow.md).
- 수신 후 변경은 결과 기록뿐이다. 회사 전용 관리자 인증·선택적 회사 등록의 DB/API/권한 설계는 여전히 승인 대기이며 미구현이다. PR·push·인프라·보안 파일 변경 없음.

## 2026-12-03 선택적 회사 등록·관리자 활성화 설계

- 플랫폼 가입을 회사 생성에서 분리하고, 회사 규모 4개 선택/건너뛰기/나중에 등록을 설계했다. 사용자의 최신 제안에 따라 관리자는 개인 사용자가 아닌 회사 전용 인증 주체로 분리하며, 초대→이메일 인증→비밀번호 설정→자동 로그인으로 [구체 설계](design/2026-12-03-optional-company-managed-administrator.md)를 갱신했다. **DB/API/세션 주체 분리/최초 스페이스 생성 권한 예외는 승인 대기이며 미구현**이다.
- 658bf23 독립 리뷰는 PASS(Medium 해소, 비차단 Low1). 느린 상태 GET이 사용자 포커스를 되가져오는 Low를 수정했고, 현재 단계에 요청한 옅은 음파 애니메이션을 추가했다. 완료/reduced-motion에는 효과를 끈다.
- 웹 format/lint/typecheck/test68/build, mock10그룹 통과. 느린 조회 포커스 검사는 변경 전 실패를 확인했다. CSS의 두 파동 시차 조정 뒤 최종 format/build·대상 mock1그룹 통과 및 캡처 직접 열람. 웹3960 반영. 기존 가입/초대 계약·DB·인프라·보안 파일은 변경하지 않았다.

## 2026-12-03 관리자 초대 결과 포커스 수정

- 36ceb0e 독립 재리뷰 FAIL(Medium1)의 비동기 결과 포커스 유실을 수정했다. 요청 중 stage → 성공 시 복사, 실패/다음 초대 시 이메일, 폼 취소 시 재발급 버튼으로 연결하며 팝업 닫힘 이후에도 현재 DOM에 맞춰 복구한다.
- 웹 format/lint/typecheck/test68/build 및 지연 응답을 포함한 mock9그룹 통과. 수정 전 4그룹 실패를 확인했다. 웹3960 반영, 커밋 후 독립 재리뷰 요청 예정. [기록](research/2026-12-03-administrator-invitation-flow.md).
- API/DB·인프라·보안 파일 변경 없음. 실제 API·메일·Safari/Firefox·화면낭독기 이번 미검사.

## 2026-12-03 관리자 등록 UI 재구성·공유 양식 중복 수정

- 사용자 요청에 따라 관리자 등록의 상단 박스/장문/체크박스/수동 갱신 버튼을 제거했다. 화살표 단계, 한 번에 하나의 입력·대기·링크 화면, 짧은 재발급 확인 팝업, 자동 상태 갱신, 홈 이동 버튼으로 정리했다.
- a497a63 독립 재리뷰 FAIL(Medium1/Low1)은 유효: 검색의 공유 양식을 필터 후 종류+ID로 합치고 초대 완료/재입력 시 이전 오류가 남지 않게 했다. [변경과 검증](research/2026-12-03-administrator-invitation-flow.md).
- 웹 format/lint/typecheck/test68/build, mock followup8·layout5, 실제 API 설정 흐름1회 통과(최종 문구 변경 전후 검사 시점은 상세 문서 참조). 1920/390/320px 캡처 직접 확인. 웹3960 최신 반영, 커밋 후 독립 재리뷰 요청 예정.
- DB/API·인프라/보안·환경·공통 하네스 변경 없음. PR/원격 변경 없음. 실제 Gmail/운영 프록시 등 기존 미완료 범위 유지.

## 2026-12-03 UI 독립 리뷰 후 조회·메뉴·초대 경계 수정

- ed7a847 리뷰 FAIL(High1/Medium3/Low2)을 확인했다. 전역 양식 검색의 공간별 조회/결과 링크, 로컬 프리뷰 메뉴, 모바일 기존 스페이스 선택, 초대 실패 안내와 기존 관리자 연속 초대를 수정했다.
- 웹 format/lint/typecheck/test68/build, 신규 mock7·기존 layout5·실제 API 제품 연동9 통과. [상세 근거](research/2026-12-03-workspace-empty-profile-layout.md). 커밋 후 재리뷰 요청 예정이며 이전 FAIL이 아직 독립 PASS로 바뀐 것은 아니다.
- 웹3960 최종 반영. DB/API 계약·인프라/보안 폴더·PR/원격 변경 없음.

## 2026-12-03 관리자 등록·빈 스페이스·마이페이지 보완

- 관리자 등록/초대 대기 화면을 작고 단계가 명확한 UI로 정리했다. 홈 빈 폴더·하단 여백, 오목이 버튼 이미지, 실제 API 마이페이지 배경/폼 높이·이동 시 스크롤을 수정했다.
- 캘린더는 홈 아래에 배치하고 스페이스 미선택 시 보드·문서·멤버·설정을 숨긴다. 빈 선택기·모바일 메뉴에 스페이스 추가 진입점을 제공하며 비관리자에게는 권한에 맞는 요청 안내를 제공한다.
- 웹 검사와 mock 브라우저 5그룹, 실제 API 설정 저장 검사 통과. [변경·검사 기록](research/2026-12-03-workspace-empty-profile-layout.md). 로컬3960 반영, 커밋 후 독립 리뷰 요청 예정. API/DB·인프라/보안 파일 변경 없음.

## 2026-12-03 이메일 인증 UI 재리뷰 완료

- 구현 `06aa2cc`의 독립 재리뷰 `ctx_8dfdf9c982fc` PASS. 이전 Medium1·Low3 모두 해소, 신규 지적 없음.
- 리뷰어 직접 실행: 웹 format/lint/tsc/test68, motion-followup5·motion5·recovery6, 추가 mock 경계8개 모두 통과. build·실제 로컬 API·회사 가입 전수·Identity/Document·Safari/Firefox·실제 Gmail 발송은 이번 독립 리뷰에서 미실행이다. [상세 기록](research/2026-12-03-email-verification-motion.md).
- 리뷰 수신 후에는 기록 문서만 변경했다. 인증 UI 구현·재리뷰를 완료했고 웹3960에서 확인할 수 있다. 실제 Gmail 발송과 Google 로그인은 기존 미완료 범위이며 PR/원격/인프라/보안 파일은 변경하지 않았다.

## 2026-12-03 이메일 인증 UI 리뷰 보완

- 2f3b0c8 독립 리뷰는 Medium1·Low3으로 FAIL. 인증 진입 전 서버 상태 재사용, 조회 오류 복구, 알아보기 대상, 숫자칸 재클릭 교체, 성공 선택 표시를 수정했다.
- 웹 format/lint/typecheck/test68/build 통과. 신규 브라우저5그룹 수정 전 실패→수정 후 통과, 기존 motion5·recovery6 및 실제 로컬 API UI4그룹 통과. [상세 기록](research/2026-12-03-email-verification-motion.md). 후속 커밋의 독립 재리뷰 요청 예정.
- 최신 웹3960 반영. DB/API·서비스 구현·인프라/보안 폴더·PR/원격 변경 없음. Gmail 실발송 등 기존 미완료 범위 유지.

## 2026-12-03 밑줄형 이메일 인증 UI

- 이메일 오른쪽 인증하기→별도6자리 입력→회색 잠금/초록 원·체크·바운스→가입 화면 복귀/인증완료 흐름을 구현했다. 오입력 빨간색·흔들림, 붙여넣기/자동완성/키보드, reduced-motion, 메모리 입력 복원을 지원하며 장황한 안내 박스를 제거했다.
- 웹 format/lint/typecheck/test68/build, mock motion5·복구6, 실제 로컬 API UI4·회사 가입6그룹 통과. [구현·검사 기록](research/2026-12-03-email-verification-motion.md). 커밋 후 독립 리뷰 요청 예정이며 아직 리뷰 PASS로 간주하지 않는다.
- 최신 프론트3960에서 확인할 수 있다. API/DB/서비스 구현·인프라/보안 폴더·PR/원격 변경 없음. Gmail 실발송과 소셜 로그인은 기존 미완료 상태를 유지한다.

## 2026-12-03 이메일 인증 재리뷰 완료

- 365212f 독립 재리뷰 PASS. 이전 Medium2·Low1 해소, 신규 지적 없음.
- 리뷰어 직접 실행: 웹 format/lint/tsc/test68, 복구 mock6경로와 추가 경계3개, 실제 인증 API2그룹·UI4그룹 모두 통과. build·실제 회사 가입6그룹은 구현자 검사 결과이며 리뷰어는 재실행하지 않았다. [검사 기록](research/2026-12-03-signup-email-verification.md).
- 결과 수신 후 변경은 기록 문서뿐이다. 이메일 중복 확인·인증 후 회사 생성은 구현·리뷰 완료했고, 실제 Gmail 발송은 발신 계정·런타임 자격 증명 설정과 외부 수신 확인이 남았다. Google 로그인·기존 범위 밖 항목은 완료로 간주하지 않는다. PR·원격·인프라·보안 폴더 변경 없음.

## 2026-12-03 이메일 인증 독립 리뷰 후 복구 수정

- 05a65af 독립 리뷰는 Medium2·Low1로 FAIL이었다. 서버 흐름 없는 verify-email의 초안 이메일 누락, 가입 응답·세션 쿠키 유실 후 소비된 증명 재POST, 발송 실패 후 이전 번호 UI 잔존을 확인해 수정했다.
- 표시 이메일 fallback을 인증 훅에 연결했다. 최종 가입 전과 불확실/410 결과 뒤 증명 상태를 읽고, 소비됐지만 세션 복구가 안 되면 POST 없이 로그인 안내를 제공한다. 발송 실패에는 이전 입력을 비운 뒤 failed/resendAfter를 동기화한다. 재발송 무효화 시점 문구도 DB 예약 기준으로 통일했다.
- 웹 format/lint/typecheck/test68/build 통과. 새 장애 주입 브라우저6경로는 수정 전 전부 실패·수정 후 통과, 실제 회사 가입6그룹(세션 쿠키 유실 후 로그인 포함)과 실제 인증 API2그룹 통과. API는 처음429로 중단했다가 제한 만료 후 통과했으며 제한 초기화·우회는 하지 않았다. 후속 커밋의 독립 재리뷰를 요청한다. 실제 Gmail 발송 설정은 여전히 미완료다.

## 2026-12-03 가입 이메일 인증 구현

- 사용자 승인 후 [구체 설계](design/2026-12-03-signup-email-verification.md)·[ADR](adr/ADR-27-signup-email-verification.md)에 따라 마이그레이션006, 발송/확인/상태 API, signup 필수 증명과 Nodemailer Gmail 어댑터를 구현했다. 기존 이메일은 회사 단계 전에 차단하며 인증된 브라우저·이메일·발송 ID를 회사 생성 트랜잭션에서 한 번 소비한다.
- 가입·verify-email 공통 인증 컴포넌트, 인증 전 다음/회사 생성 차단, 이메일 변경·만료·오입력·재발송·실패 안내, 레거시 가입 진입 통합을 적용했다. 기존 사용자 로그인과 최초 관리자 초대 수락은 유지한다.
- 웹65·Identity13·Document12 단위 테스트와 세 앱 format/lint/typecheck/build 통과. 가입 API2그룹·저장소4그룹·UI4그룹, 회사 가입5·제품9·설정·관리자4·API14·저장 보호9·인증 제한4 회귀 통과. [검사 기록](research/2026-12-03-signup-email-verification.md). 1440/390/320px 인증 UI 캡처 확인, 가로 넘침·번호 입력/버튼 겹침 없음.
- 프론트3960, Identity4010, Document4020, 개발 메일함 http://127.0.0.1:4030 실행 중. 로컬 메일함은 실제 이메일 발송이 아니다. Gmail 실제 발신 주소·런타임 자격 증명이 없어 외부 발송 검증은 미완료이며 Google 로그인은 후속 범위다. 운영 프록시 IP·초대 메일/비밀번호 재설정·기존 미완료는 유지한다. 인프라/보안/시크릿·공통 contracts 파일, PR·원격은 변경하지 않았다.

## 2026-12-03 회사 가입 수정 리뷰 완료

- 구현 `901226924e11f7673eec0f63cc74c39500d2c51b`의 독립 리뷰 `ctx_e9ff9ad912ba` PASS. 이전 Low3건 해소, 신규 지적 없음.
- 리뷰어가 웹 단위64·format/lint/typecheck·회사 가입 브라우저5그룹을 직접 통과했다. build·수정 전 실패 재현·모바일/시각·백엔드/부하 검사는 이번 리뷰에서 미실행이며 기존 구현자 결과와 구분한다.
- 사용자 요청 회사 가입 오류 안내/복구, placeholder 변경, 안내 박스 제거와 후속 수정을 완료했다. 결과 수신 후 변경은 기록 문서뿐이다. 기존 계정의 신규 회사 추가 API·일반 idempotency·운영 프록시 IP 등 기존 미완료는 유지하며 PR/원격/인프라/보안 폴더는 변경하지 않았다.

## 2026-12-03 회사 가입 복구 독립 리뷰 및 Low 보완

- `91b781e` 독립 리뷰 `ctx_718aef274acb` PASS(Critical/High/Medium 없음, Low3). 리뷰어가 웹 단위62·format/lint/typecheck, 회사 가입 브라우저4그룹, 기존 설정 흐름을 직접 통과했다. build·수정 전 실패 재현·전수 시각/모바일은 독립 리뷰에서 미실행이다.
- Low1: 세션 쿠키까지 유실되어 자동 복구할 수 없는 경우에도 로그인 후 홈의 미완료 관리자 등록 알림으로 이어갈 수 있음을 안내했다. 인증 없이 복구하지 않는 제한은 유지한다.
- Low2: 회사명은 NFC 정규화 후 비교하며 일치하는 executive 회사가 정확히1개일 때만 기존 서버 권한 확인을 진행한다. 정규화 후 중복 후보는 선택하지 않는다. 저장된 회사명이나 DB/API는 변경하지 않는다.
- Low3: 중복 이메일 확인 후 회사 온보딩과 기존 가입 폼의 제출 버튼/Enter/submit 처리를 차단한다. 온보딩은 이메일 수정·로그인으로 이동하며, 기존 가입 폼은 이메일 편집이나 로그인 전환이 가능하다.
- 후속 변경 웹 format/lint/typecheck/test64/build, 회사 가입 브라우저5그룹 통과. 최신 웹3960 반영, PR/원격/DB/백엔드/인프라/보안 폴더 변경 없음. 후속 구현의 독립 재확인은 요청 예정이다.

## 2026-12-03 회사 만들기 중복 오류 수정

- 실제 API에서 동일 회사명은 허용되지만 기존 이메일 재가입은409임을 확인했다. 가입 전용 오류 안내·로그인/이메일 수정 경로와 인증된 창립자 등록 복구를 적용했다. 가입 성공 뒤 세션 재조회 실패로 회사 화면에 갇히는 경로도 분리했다.
- 회사 placeholder를 일반 입력 안내로 바꾸고 요청한 임원·최초 관리자 설명 박스를 제거했다. [원인·범위·검사 기록](research/2026-12-03-company-signup-recovery.md).
- 웹 format/lint/typecheck/test62/build, 실제 가입 오류·복구 브라우저4그룹 통과. DB/API/백엔드·인프라/보안 폴더는 변경하지 않았다. 최신 웹3960에서 확인할 수 있으며 구현 커밋의 독립 리뷰는 요청 예정이다.

## 2026-12-03 최초 관리자 안내 후속 리뷰 완료

- 구현 `2a46fb03b7e48a4ffbfd84c73afaeed44be66280`의 독립 리뷰 `ctx_1702fb2c6aea` PASS 수신. 신규 지적 없음. Low2 관리자 대기 안내와 Low3 링크 분실 안내는 해소됐다.
- 리뷰어가 웹 단위56·format/lint/typecheck 및 임원 홈 3상태/링크 안내/재지정 동의/390px 브라우저 검사를 직접 통과했다. build·전수 통합·개별 캡처 픽셀·320/1920px 재확인은 이번 리뷰에서 미실행이다.
- Low1 초대 폐기 시각·행위자 감사 이력은 미해결이며 별도 DB/API 설계·승인 범위다. 기존 외부 서비스·운영 프록시·v1.3 전체 문서 권한의 미완료 항목도 유지한다. 판정 수신 후 변경은 결과 문서뿐이며 PR/원격/인프라/보안 폴더를 변경하지 않았다.

## 2026-12-03 최초 관리자 독립 리뷰 및 안내 후속

- `6d8c422`의 독립 리뷰 `ctx_da87f536cc8a` PASS 수신(Critical/High/Medium 없음, Low3). 리뷰어가 단위77, 변경3앱 format/lint/typecheck, 최초관리자API4·기존API14·제품브라우저9·설정·저장보호9를 직접 통과했다. build·개별 시각 실측·PDF 원문·격리 마이그레이션은 리뷰어 미검사이며 구현자 결과와 구분한다.
- Low2: 임원 스페이스0 홈에서 최초 등록/초대 수락 대기 안내를 확인하고 이후 관리자 스페이스 참여 초대 순서를 설명했다. 참여 스페이스가 없는데 문서 작성을 권하던 안내도 수정했다.
- Low3: 초대 링크는 화면 이탈/새로고침 후 재열람 불가, 분실 시 같은 이메일로 명시적 폐기 후 새 링크 생성, 이전 링크 무효를 안내했다.
- Low1: 재지정의 폐기 시각·행위자 감사 이력은 아직 없으며 [후속 설계 범위](design/2026-12-03-policy-v13-onboarding.md)에 기록했다. DB/API 추가 승인 전에는 새 이력 계약을 도입하지 않는다.
- 브라우저로 임원 홈 등록 전/수락 대기/등록 후 참여 대기, 링크 새로고침 후 분실 안내, 폐기 동의 전 재지정 비활성, 390px 가로 넘침 없음과 pageerror 없음을 확인했다. 웹 format/lint/typecheck/test56/build 통과. 기존 PR/원격/인프라/보안 폴더 변경 없음.

## 2026-12-03 최초 관리자 등록 및 관리자 화면 보정 (최신)

- 사용자 승인 [v1.3 최초 관리자 설계](design/2026-12-03-policy-v13-onboarding.md)를 구현했다. 신규 회사 창립자는 임원, 별도 초대 수락자는 관리자다. 등록 상태·동시 초대/수락·명시적 재지정과 기존 관리자 추가 화면을 연결했다. 기존 회사의 역할은 변경하지 않는다.
- 오목이 실제 패널, 밝은 폴더, 공통 이미지/색상 선택기, 관리자 갤러리 안내, 모바일 설정/프로필, 표 추가 버튼, 자세한 페이지 안내를 보정했다. 공통 프레임을 유지해 이동 시 사이드바 재마운트를 제거하고 버튼 눌림 scale을 제거했다.
- web/Identity/Document format/lint/typecheck/build, 단위77(56/9/12), 최초 관리자 API4그룹, 기존 API14, 제품 브라우저9그룹, 저장 보호9 통과. 별도 격리 DB에서 신규 마이그레이션과 기존 관리자 이행/재실행을 통과했다. [구현·검사 근거와 한계](research/2026-12-03-policy-v13-onboarding-ui.md).
- 웹3960/Identity4010/Document4020을 유지한다. 독립 리뷰는 최종 커밋 이후 요청한다. v1.3 공동 작성·다중 팀 승인·인계 전체 완료를 뜻하지 않는다. PR #116·원격 브랜치·인프라/보안 폴더는 변경하지 않았다.

## 현재 상태

- 홈 대시보드에서 탭의 스페이스와 건너뛰기 빈 상태를 표시한다. 시안 데이터는 /preview/home에서 확인한다 (#102).

- 첫 스페이스 생성·건너뛰기와 홈의 스페이스 표시를 연결했다 (#100).

- 회사 만들기 화면에서 인증 안내와 첫 스페이스 진입을 연결했다 (#98).

- 회원가입 화면에 계정·회사 2단계 표시, 입력 검증, 필수·선택 약관 동의를 구현했다 (#96).

- 웹·Identity·Document와 RAG HTTP API의 디렉토리 및 소유 경계를 마련했다. 웹에 로그인 화면과 상태 미리보기를 추가했다 (#94, 이후 승인된 Tailwind 전환 적용). [구조](../../../setting.md)
- pnpm 워크스페이스와 [공유 스키마 패키지](../../../packages/schemas/package.json)를 유지한다.

- 페이지 현황판(/pages)에 인증·협업·보고서·관리·공개 화면 31개와 모달·로딩 등 8개 상태를 등록했다. 37개 시안을 각 화면에 연결했고, 인증·온보딩·워크스페이스·공개·내부 도구 라우트 그룹으로 URL을 유지했다 (#103).

- 한글 문서 링크와 반려 모달, 스페이스 삭제·재생성 시 문서 격리, 여러 스페이스 초대, 주간 차트 PDF 출력을 브라우저에서 재검증했다 (#103).

- 팀장 승인으로 SSR 웹 스타일을 Tailwind CSS로 전환하고 공통 UI는 shadcn/ui로 구성했다. 참고용 마케팅 3개 라우트를 범위에서 제외하고 문서 보드에 검토 흐름과 연결되는 칸반을 적용했다 (#103).

- 시안 37개를 페이지와 상태별로 대조해 문서 편집·열람, 협업·보고서, 계정·공개 화면을 보정했다. 반려 이력과 현재 사유를 분리하고 보드의 장문 제목 대화상자와 키보드 포커스를 수정했다 (#103 후속).

- 문서 편집·열람에 BlockNote 한국어 에디터를 연결하고 섹션 저장과 기존 텍스트·표 변환을 적용했다. Confluence 로그인 세션의 템플릿·블록 갤러리와 새 초안·요소 메뉴를 REA로 관찰하고 근거를 기록했다 (#103 후속).

- BlockNote 초기 실행 취소·기존 텍스트·저장 실패에 따른 본문 유실을 수정하고 회귀 검사를 추가했다. 미리보기 초안, 댓글 작성자, 검색 필터, 보고서 열람 상태·비교, 설정 탭별 저장과 템플릿 표시 데이터를 연결했다 (#103 후속).

- 수식·단독 별표와 목록·인용 보존, 새로고침 시 읽음 목록 병합, 템플릿 적용의 본문·섹션 동시 저장, 템플릿 ID·이전 이름 호환, 탭별 취소와 댓글 출처 범위를 보완했다 (#103 후속).

- 템플릿·블록에 실제 본문 상세 미리보기와 별표·이전/다음 탐색을 연결하고 사용자 템플릿 본문 저장·재편집을 추가했다. 패널·결정·상태·2단 레이아웃을 전용 BlockNote 블록과 `/` 메뉴로 제공한다 (#103 후속).

- UI_INTERACTIONS.md 전체를 확인하고 팀장 결정으로 새 템플릿 작성·편집·저장은 유지한다. 갤러리 선택·필터·검색·Escape, 자동 생성 템플릿 사용 제한과 입력 모달 닫힘을 보정했다. 템플릿 메뉴 Escape 입력 유실, 빈 제목 보드 카드, 사용자 템플릿 검색·ID 링크 및 미리보기 이동 포커스를 수정했다. 페이지별 재대조와 실행 근거는 [UI 동작 대조 기록](research/2026-12-01-ui-interactions-audit.md)에 갱신한다 (#103 후속).

## 2026-12-01 후속 재대조

- `fix/fullstack/design-parity`에서 인증·온보딩, 홈·공통 셸, 템플릿·블록, 문서 작성, 구성원·초대·계정·설정, 오목이·알림·검색, 보고서·비교·PDF, 정책·문의·404·요금제를 화면 묶음별 한국어 커밋으로 보정했다. PR은 만들지 않는다는 팀장 지시를 유지한다.
- 사용자 결정은 첫 스페이스 게임 선택 입력, 임원 프리뷰의 관리 권한, 문서 검토의 지정 리뷰어 프리뷰다. 실제 인증·서버 권한으로 확대하지 않는다.
- Confluence 로그인 세션에서 템플릿·블록·편집 메뉴·호버·레이아웃을 REA로 관찰하고 [33개 추가 관찰 행렬](research/2026-12-01-confluence-interaction-matrix.md)을 남겼다. 분석용 임시 초안은 정리했다.
- 템플릿 내부 링크/이미지 폼이 원본을 조기 저장하던 문제와 파일 패널 Escape 입력 유실을 고쳤다. 저장소의 `apps/papers_web/scripts/check-template-dialog.mjs`로 수정 전 실패·수정 후 통과를 확인했다.
- 문서 자동 저장은 3초 입력 대기, 저장 실패 시 초안 유지·재시도, 이탈 확인을 제공한다. 표의 첫 헤더 행·수식·태그·주석·목록·인용·최초 Undo 회귀를 포함해 단위 테스트 38개를 확인했다.
- `/pages`에 원본과 PC·MO 실제 캡처를 나란히/투명도 겹침으로 비교하는 기능을 추가했다. 39개 페이지·상태와 37개 원본 시안·74개 실제 캡처를 연결했다. 전체 비교 모달37개/이미지148회 로드 검사를 통과했다. 시안과 승인된 차이 및 프론트 프리뷰 한계도 함께 기록한다.
- 문서 열람·검토·코멘트를 구성요소로 분리하고 원본 배치·표·반려 상태를 복원했다. 지정 리뷰어 관점, 보드/편집기의 현재 팀장 자격, 저장 실패 재시도, 실제 문서 저장본을 바꾸지 않는 완료 프리뷰를 검사했다.
- format·lint·typecheck·38개 단위 테스트·프로덕션 build가 통과했다. 3960 서버를 최신 빌드로 갱신하고 핵심 이미지/링크 템플릿 저장 회귀도 프로덕션에서 통과했다. 프로덕션39개 URL×1920·390·320px=117건에서 기대 HTTP 응답, 가로 넘침 없음, 런타임 오류 없음과 빈 홈·칸반 표시를 확인했다.

## 2026-12-02 카탈로그 확장 진행

- Confluence 페이지 양식 143개와 블록 양식 21개를 REA·Playwright로 각각 관찰했다. [전체 관찰 목록](research/2026-12-02-confluence-catalog.md)에 현재 계정의 143개 표시와 요청의 144개 차이를 기록했다.
- 기본 템플릿은 기존 9개에 게임 기획·개발/QA·라이브 운영·범용 업무 46개를 추가해 55개다. 블록은 기존 12개에 업무 양식 31개를 추가해 43개다. 같은 구조화 본문으로 갤러리 썸네일·상세·편집기 삽입을 제공한다.
- 본문 폰트 토큰을 한 단계 줄이고 전역 스크롤바와 우측 미리보기 등장 애니메이션을 적용했다. 11px 이하 보조 표시와 양식 축소 썸네일은 별도 크기를 유지한다.
- 현재 3960은 변경 사항을 보는 개발 서버다. `/pages`의 2026-12-01 비교 캡처는 이번 변경 이전 자료다.
- 팀장 요청으로 코드 검증·리뷰 세션, 테스트·린트·타입 검사·프로덕션 빌드는 실행하지 않았다. 브라우저는 요청된 양식 관찰·화면 캡처에만 사용했다. 이전 날짜의 검사 통과 결과는 이번 변경에 적용하지 않는다.
- 백엔드의 [구체 설계안](design/2026-12-02-backend-proposal.md)과 [ADR-12](adr/ADR-12-mysql-service-persistence.md)는 이후 같은 날 팀장 승인을 받았다. 구현 현황은 다음 절을 따른다.

## 2026-12-02 승인된 백엔드 구현

- #27: NestJS Identity에 MySQL 계정·회사·팀·멤버십·스페이스·초대·서버 세션을 구현했다. 관리자 전용 계정, 마지막 관리자 보호, 지정 이메일 초대·단일 사용·만료, scrypt·세션 해시·Origin/CSRF 처리를 적용했다.
- #12: NestJS Document에 회사/시스템 템플릿·블록 CRUD, 문서 계층·본문 저장, 작성자·리뷰어·참조자 ACL, 버전 충돌 409, 검토 상태·반려 이력·댓글·감사 이력을 구현했다. 회사/스페이스 범위를 요청마다 검사하며 Identity DB에 직접 접근하지 않는다.
- MySQL 계정과 스키마를 서비스별로 분리했다. `001_identity`, `001_document`, `002_comment_reply_cleanup`을 로컬 전용 컨테이너에 적용했다. 선택 가능 기본 템플릿 54개와 블록 43개를 시드로 저장했다. 자동 생성 전용 양식은 수동 생성 카탈로그에서 제외했다.
- 승인된 사용자 API를 [Identity OpenAPI](../../../contracts/openapi/identity.v1.json)와 [Document OpenAPI](../../../contracts/openapi/document.v1.json)에 기록했다. 자세한 실행 및 범위는 [Identity README](../../../apps/identity/README.md), [Document README](../../../apps/document/README.md)를 따른다.
- 웹 `/workspace`에서 서버 계정 로그인·가입·초대·스페이스·문서 명시적 저장·검토·댓글·기본 양식 선택을 연결했다. 인증/초대/문서/카탈로그 UI와 API 상태 훅을 분리했다. 기존 `/spaces/demo/**`는 브라우저 프리뷰이며 자동 데이터 이전은 하지 않는다. 전체 기존 화면이 서버에 연결된 것은 아니다.
- 현재 웹은 최신 실행 빌드 3960, Identity 4010, Document 4020, 로컬 MySQL 33071이다. MySQL은 루프백에만 노출한다. 컨테이너 데이터는 런처를 껐다 켜도 보존하며 기존 팀 DB·배포 설정은 변경하지 않았다.
- 실행을 위한 shared server·Identity·Document·웹 build와 SQL 적용·시드만 수행했다. 사용자 지시로 테스트·린트·독립 코드 리뷰·기능 검증 세션은 수행하지 않았다. 서버 기동·컴파일을 기능 검증 통과로 간주하지 않는다. `/workspace` MO·반응형 확인 상태도 완료로 표시하지 않았다.
- 남은 범위: 기존 프리뷰 화면 전반의 서버 전환, 사용자 양식 CRUD의 기존 갤러리 연동, 실제 이메일/인증/비밀번호 재설정, 확정 S3 스냅샷·Outbox·RAG·ABSA 연동 및 운영 배포. 분산 인증 시도 제한은 운영 설계가 필요하다.

## 2026-12-02 claude_message.md 범위 수정

- 이번 추가 작업은 팀장이 지정한 `claude_message.md`의 공통·인증 항목만 반영했다. 비어 있는 홈 항목과 백엔드 기능은 확장하지 않았다.
- 페이지 이동 애니메이션을 제거하고 우측 도구 레일을 약 2/3 폭으로 줄였다. 좌측 축소 메뉴 버튼 폭을 통일하고 폭 전환 중 찌그러짐을 유발하던 그리드 애니메이션을 제거했다. 데스크톱 축소 상태의 별도 전체 메뉴 버튼은 제거했고 사이드바가 사라지는 모바일의 탐색 버튼은 유지한다.
- 스페이스 드롭다운 폭·목록 높이·글자색을 정리하고 중복 헤더 대신 점선 추가 버튼을 넣었다. 프로필 이름·상단 걸침 임원 배지·우측 계정 메뉴, 메뉴 아래 구분선, 현재 경로에 따른 하위 메뉴 기본 열림을 반영했다.
- 툴팁 색상·간격을 통일하고 홈·보드·설정 툴팁은 축소 상태에서만 표시한다. 맨 위로 툴팁은 제거했다. 알림은 분류 우측에 작은 날짜를 배치했다.
- [driver.js ADR](adr/ADR-103-contextual-page-guide.md)에 따라 알아보기를 현재 페이지 요소를 강조하는 한국어 안내로 교체했다.
- 인증 필수값 별표·absolute 오류 공간, 가입 문구·약관 보기 위치·제품 소식 선택 제거·다음 버튼·흰색 단계 숫자를 적용했다. 기존 3개 동의 값은 필요한 2개로 읽는다. 미리보기 설명은 제거했으며 메일 발송 성공 문구를 새로 넣지 않았다.
- Playwright는 화면 캡처에만 사용했다(`/tmp/pb-message-*.png`). 실행용 웹 build 외 코드 리뷰·테스트·린트 검증 세션과 PR은 진행하지 않았다.

## 다음 작업

- 승인된 다음 범위에 따라 기존 프리뷰 화면의 서버 연동을 확장한다.
- 문서 확정본과 현재 권한 확인, RAG 검색, ABSA 대시보드와 주간 보고서 요청의 공통 입출력 예시를 담당 트랙과 검토한다.
- 기존 이슈 #12 구현 진입점과 수용 기준은 새 Document 경계에 맞춰 Projects에서 확인한다.

## 2026-12-02 페이지별 추가 요청 19개 반영 (#103)

- `claude_message.md`의 미완료 추가 항목만 대상으로 공통 사이드바·메뉴 애니메이션, 트리형 서브메뉴와 접힌 메뉴, 공통 OptionSelect, 원형 자르기 없는 우측 오목이를 적용했다.
- 홈 v2는 첨부 명세에 따라 내 할 일·최근 문서·도착 안내·주간 일정·소식/시작하기·바로 시작으로 구성했다. 추천 비율을 홈에서 제거했고 `/preview/home?state=empty`, `?state=no-report`와 다중 로컬 스페이스 카드를 제공한다.
- `/spaces/new`와 첫 스페이스 폼을 공유하되 제목을 구분한다. 이미지 자르기/이동/확대와 아바타 적용, 기존 스페이스 보존, 생성 후 `/onboarding/invite` 복수 이메일·역할·건너뛰기를 연결했다. 서버 관리자 세션은 승인된 스페이스/초대 API를 사용하며 초대 링크를 직접 전달한다. 실제 메일 발송과 서버 아바타 저장 API는 미구현이며 프리뷰는 브라우저 데이터다.
- 갤러리는 15개씩 추가 노출하고 끝에서 중단한다. 추천 우측 패널을 기본 표시하고 별표 상시 노출/애니메이션, 카테고리별 색상, 실제 BlockNote 미리보기, 상단 툴바·우측 정보 복제 편집을 적용했다. 사용자 블록과 템플릿을 분리해 보존한다.
- 보고서 목록의 유형/스페이스 열 제거, 전달자 표기, 우측 필터와 페이지네이션을 적용했다. 칸반 v5 카드의 우선순위·분류·요약·구성원·반려 사유와 칼럼 접기/정렬 및 필터를 연결했다.
- `/pages`에 신규 경로와 2026-12-02 원본 PNG·1920/390px 캡처를 추가했다. 원본 대비 폰트 축소·우측 레일 폭·기본 접힌 메뉴는 이전 사용자 지시를 유지한다.
- 실행 화면을 위한 프로덕션 빌드와 시각 대조 캡처만 수행했다. 테스트·린트·독립 검증/리뷰·PR·push는 사용자 지시에 따라 수행하지 않았다. 빌드 성공을 기능 검증으로 보고하지 않는다.

## 2026-12-02 템플릿·블록 본문 차별화 (#103)

- Confluence 페이지 템플릿 143개 및 블록 21개를 다시 개별 열어 구조와 캡처를 수집했다. [근거·양식별 적용표](research/2026-12-02-authored-form-layouts.md)에 기록했다.
- 수동 선택 가능한 기본 템플릿 54개와 확장 블록 31개를 목적별 본문으로 재작성했다. 아트·UX·레벨의 예시 도식, 밸런스·경제·QA의 전용 표, 런북의 절차·복구, 회고의 분류 패널 등 구성을 분리했다. 기본 블록 12개는 고유 동작을 유지한다.
- 전체 썸네일을 실제 구조화 본문에서 만들고 우측 미리보기는 문서 폭을 유지한 채 축소한다. 카드 상단 잘림과 좁은 다단 패널의 과도한 줄바꿈을 수정했다.
- Document 시드를 같은 원본에서 생성하고 로컬 기본 카탈로그를 명시적으로 갱신했다. 사용자 문서·복제본을 유지한다. 로컬 이미지 도식 경로만 허용하며 새 DB 스키마·API·의존성을 추가하지 않았다.
- 웹·Document 실행 빌드, 시스템 카탈로그 갱신, 시각 캡처를 수행했다. 테스트·린트·리뷰·독립 검증·PR·push는 사용자 지시대로 생략했다.

## 2026-12-02 홈 v3·갤러리 안내·구성원 복구 UI (#103)

- 사용자 추가 체크리스트의 공통 메뉴, 홈 v3, 월간 캘린더, 갤러리·에디터·보드·보고서·멤버·404·오목이 플로팅 대화를 반영했다. `claude_message.md`의 해당 미완료 항목을 체크했다.
- 홈은 폴더 문서 장수/핀 우선순위/호버 부채꼴/스크롤 가장자리 페이드, 월간 캘린더와 `/calendar`, `/guide`, 오목이 스페이스 선택·없음 모달로 구성한다. 실제 로컬 스페이스와 시안 프리뷰를 분리한다.
- 갤러리 우측은 사용자 결정대로 선택 안내를 먼저 보여주고 사용 이력이 있는 경우 최근 양식을 추가한다. 즐겨찾기 필터와 고정 필터바, 복사 툴팁, 에디터 상단 고정 툴바·빈 체크/표·항목 왼쪽 미리보기·독립 스크롤을 반영했다.
- 보드는 동일 높이 칼럼과 내부 스크롤, 작은 카드·분류 우측 우선순위로 정리했다. 보고서는 10개 단위 페이지네이션과 오른쪽 검색을 적용했다. 멤버는 조직도/리스트 전환·상시 관리 메뉴·30일 복구 UI를 제공한다.
- 구성원 복구의 서버 설계는 [제안서](design/2026-12-02-membership-recovery.md)에 작성했다. 회사 탈퇴와 스페이스 제거 분리, UTC 만료, 동시성·중복 복구, 활성 ACL·관리자 예외를 다룬다. 새 DB/API/서버 변경은 적용하지 않았다. 프리뷰 UI의 탭 저장을 실제 서버 기능으로 간주하지 않는다.
- 실행용 웹 build 성공. Playwright로 1920px 화면 및 390px 홈·캘린더·보드·멤버, 팝업/채팅/에디터 호버를 캡처하고 시각 조정했다. `/pages`에는 새 홈·빈 홈·캘린더·보드 원본과 실제 캡처를 연결했다. 테스트·린트·독립 코드 리뷰·PR·push는 사용자 지시에 따라 생략했다.
- 구현 커밋: df29937 공통 메뉴·대화, 1147bcb 홈·캘린더, 732c53c 문서·보드·멤버·404. 웹 실행 포트는 3960이다.

## 2026-12-02 UX 재작업 — CSS 충돌·대비·화면 밀도

- 사용자 피드백에 따라 구현 체크와 시각 완성도를 구분하고 작업 화면을 다시 열었다. 플로팅 채팅의 기존 오목이 페이지 CSS 충돌, 조직도 span이 아바타 색을 덮는 문제, 축소 로고/토글 겹침을 수정했다.
- 홈 고정 높이를 가용 높이에 맞추고 구성원 역할 카드의 과도한 확장을 제한했다. 본문·보조 글자 토큰을 14/13/12px로 정리했다. 오목이 작성 화면은 문서·대화 내부 스크롤과 고정 입력창으로 변경했다.
- 모바일 갤러리의 과도한 안내 높이를 축소하고 선택 미리보기를 닫을 수 있는 하단 패널로 분리했다. 필터는 한 줄 가로 스크롤로 처리한다.
- 1440px 작업 화면(홈·템플릿·블록·문서 작성·멤버·보고서·설정·마이페이지·캘린더·오목이·로그인·가입)과 390px 문서·멤버·보고서·템플릿·회사·스페이스·알림·검색·초대·인증 화면을 캡처했다. 확인한 결함과 수정 후 주요 화면을 직접 대조했다. 캡처 위치 /tmp/pb-ux. 시안 완전 일치나 전체 기능 검증 완료를 의미하지 않는다.
- 실행용 build만 수행하고 독립 리뷰·테스트·PR·push는 진행하지 않았다.

## 2026-12-02 클릭 메뉴·조직도·고정 영역 재작업 (#103)

- 최신 채팅을 우선하여 좌측 메뉴/프로필/알림의 hover 열기를 제거했다. 경계 토글은 32×32px, 우측 절반 돌출로 고정한다. 밝은 스페이스 아바타와 어두운 선택 메뉴의 텍스트 대비를 수정했다.
- 홈 핀의 툴팁과 꽂기 모션을 제거하고 즉시 고정한다. 최근 문서가 첫 스페이스에만 몰리던 표시를 수정하고 프리뷰 회의록 이름·본문을 몬스터 디펜스로 연결했다. 기존 프로토타입 문서 본문은 이전 링크를 위해 유지한다.
- GSAP 대기 메시지와 reduced-motion 분기를 추가했다. 플로팅 채팅의 모든 헤더 버튼을 정사각형으로 만들던 선택자가 이름 영역까지 축소하던 결함을 해결했다. 답변은 UI 프리뷰이며 RAG 연동 완료가 아니다. [ADR](adr/ADR-103-gsap-ui-motion.md)
- 조직도는 역할별 연결 구조와 모바일 세로 배치로 구성했다. 비활성 구성원은 원래 리스트/조직도에 회색으로 남고 다시 활성화할 수 있다. 메뉴 버튼은 32×32px로 고정했다. 서버 멤버십 정책은 변경하지 않았다.
- 갤러리의 스크롤 부모 패딩을 콘텐츠로 옮겨 필터가 실제 상단에 붙도록 했다. 모바일 검색/알림 메뉴 여백과 편집기 정렬을 수정했다. 보고서 유형·스페이스 열 제거는 최신 MD 요청대로 유지한다.
- 프로덕션 실행 build와 Playwright 화면 캡처를 수행했다. 작업 화면 41개 항목의 1920×1080·390×844 스냅샷을 /pages에 갱신했다. 팝업·접힘 메뉴·조직도·비활성 행·채팅·스크롤 고정 상태도 직접 열어 캡처했다. 화면 캡처를 전체 기능 검증 또는 시안 완전 일치로 표현하지 않는다.
- 사용자 요청대로 테스트·린트·독립 리뷰·PR·push는 실행하지 않는다.

## 2026-12-02 문서 작성 높이·상단 여백 수정 (#103)

- 문서 작성 화면의 고정 높이 계산을 제거하고 부모 영역부터 flex로 가용 높이를 전달한다. 상단 작업 바 아래 editorSplit과 양쪽 패널이 화면 하단까지 채워진다.
- documentStage padding-top을 0으로 설정했다. 모바일 단일 열 배치는 유지하며 PC의 독립 스크롤 규칙은 2열 구간(1101px 이상)에만 적용한다.
- 실행용 웹 빌드 완료. 1920px·1280px에서 split/본문/우측 패널 하단이 모두 main 하단과 일치했고, 390px에서도 padding-top 0을 확인했다. 별도 테스트·리뷰·PR·push는 진행하지 않는다.

## 2026-12-02 문서·보드·댓글·설정 후속 수정 (#103)

- PC 문서 작성 surface와 부모를 100vh로 명시하고 탭 활성 스타일의 테두리 깜빡임을 제거했다. 보드 전체 카드 링크와 드래그를 구분하고 더보기 버튼의 호버 소실·세로 늘어짐, 칼럼 접기 툴팁과 메뉴 스타일을 수정했다. 사이드바 화살표를 버튼 중앙에 배치했다.
- 오목이 프로필은 GSAP 하단 슬라이드와 기존 채팅 딤, 80% 높이의 SNS 형태로 구성했다. 구성원은 관리자→임원→팀장→직원 계층과 권한 변경 확인 팝업을 제공한다.
- 스페이스 설정의 사진 변경·저장, 자동 약어, 일반 탭 우측 하단 삭제 텍스트를 적용했다. 위험 구역 탭을 제거하고 토글 손잡이의 CSS translate/transform 중복 이동을 해소했다.
- 반려 사유를 댓글로 표시하며 리뷰어/참조자 댓글과 작성자 1회 답글을 부모별로 묶었다. PC 문서 본문과 코멘트는 각각 내부 스크롤한다. 역할 선택은 승인된 프리뷰 동작이며 서버 ACL 변경이 아니다.
- 보고서 지표·그래프·리뷰 카드를 동일 3열 그리드에 정렬했다. 1920px와 390px 화면을 열어 캡처하고 실제 마우스 드래그, 전체 카드 클릭, 이미지 저장/재접속, 댓글 중첩과 다수 댓글의 내부 스크롤을 확인했다. 실행용 build 완료. 테스트·린트·독립 리뷰·PR·push는 생략했다.
- 실행 서버: http://localhost:3960. 전체 시안 일치 또는 서버 연동 완료를 뜻하지 않는다.
- 이번 변경과 관련된 현황판 14개 항목의 PC/MO 캡처 28개를 갱신했다. 구현 커밋: 3a17172, 25b198f, 5dcb3c9, 1259ed2.

## 2026-12-02 계정 UX·공개 페이지 및 기존 API 연결

- 인증 단계 흰색 숫자, 공통 아바타 자르기와 이미지/색상 상호 배타 상태, 상단 관리자·임원 조직도, 마이페이지 업무 공간, 보드 카드 호버 및 공통 탄성 모션을 반영했다.
- `/welcome` 메인, `/about` 소개를 추가했다. 요금제·가이드·정책·문의의 공개 디자인을 통일하고 404 모션을 추가했다. 공개 안내와 작업 페이지별 알아보기, 최신 28개 PC/MO 캡처 링크를 `/pages`에 제공한다.
- Document에서 원댓글 역할과 작성자의 부모당 답글 1개를 제한하고 반려 사유를 코멘트로 기록한다. `/workspace` 사용자 양식 CRUD·비동기 저장 실패 유지, 회사 구성원 목록/권한 변경 확인을 기존 API에 연결했다.
- 새 프로필/스페이스 설정 DB·API의 [구체 설계안](design/2026-12-02-account-space-settings-api.md)은 이후 같은 날 팀장 승인을 받았다. 구현 내역은 다음 절을 따른다. 기존 프리뷰 전체의 서버 전환과 외부 이메일/RAG/ABSA/S3/Outbox는 미완료다.
- 웹·Document 빌드 완료, 3960/4010/4020 실행 유지. 테스트·린트·독립 리뷰·검증 세션·PR·push 미실행. [구현/화면 관찰 기록](research/2026-12-02-public-pages-and-account-ux.md)을 기준으로 완료 범위를 구분한다.

## 2026-12-02 승인된 계정·스페이스 설정 확장 (#27)

- Identity에 본인 프로필·업무 소개·알림·비밀번호, 관리자 스페이스 설정·삭제 API를 구현했다. `002_account_space_settings.sql`을 로컬 DB에 적용했다. 새 API 입력/응답은 [앱 README](../../../apps/identity/README.md), 결정은 [ADR-27](adr/ADR-27-account-space-settings.md)에 기록한다.
- 비밀번호 변경 시 현재 세션을 유지하고 다른 세션을 폐기한다. 소프트 삭제 공간은 Identity 목록/권한 사실과 초대 대상에서 제외되며 Document의 기존 접근 확인에서 차단된다. 삭제 후 같은 이름의 새 공간은 다른 UUID로 생성한다.
- 로그인한 `/me` 및 UUID 스페이스 설정을 API에 연결했다. 탭별 저장/취소, 실패 시 입력 유지, 비밀번호 폼, 이미지 자르기·색상 비활성, 이름 재입력 삭제를 제공한다. 생성 후 이미지 설정 실패는 기존 생성 ID로 재시도한다. `/workspace`에서 설정으로 이동할 수 있다.
- 첨부 아키텍처 가이드 v0.5의 서비스별 DB 소유/현재 권한 HTTP 확인을 참고했다. 인프라·보안 폴더와 배포 파일은 수정하지 않았다. 아직 확정되지 않은 가이드 예시는 새 계약으로 추가하지 않았다.
- Identity·웹 실행 빌드 완료, 로컬 마이그레이션 적용 및 3960/4010/4020 서버 갱신. 별도 테스트·린트·코드 리뷰·독립 검증·PR·push는 실행하지 않는다.
- 남은 범위: 전체 기존 프리뷰 서버 전환, 실제 메일 발송, 분석 서비스·S3/Outbox 운영 연결, 이번 확장의 공통 OpenAPI 반영. 이미지 저장과 보고서 수신 설정 저장을 운영 업로드·자동 보고서 생성 완료로 해석하지 않는다.
- 구현 커밋: `52110ba` (Identity/API), `bb666d7` (웹 연결). [실행 기록과 PC/MO 캡처](research/2026-12-02-account-settings-runtime.md). 비밀번호/삭제의 별도 회귀 시나리오는 미실행이다.

## 2026-12-02 전체 검사·프론트엔드 기능 분리 (#103, #27)

- 사용자 재승인에 따라 테스트·린트·타입·빌드와 구현자 코드 점검을 수행했다. 이전 검사 생략 기록과 구별한다. PR·push·인프라/보안 폴더 수정은 하지 않는다.
- `src/app` URL 그룹은 유지하고 업무별 `src/features/{feature}/components|model`, 공용 `components/ui|common`, `lib/api`, `providers`로 정리했다. [구조와 이유](design/2026-12-02-frontend-architecture.md).
- 이미 설치된 TanStack Query로 세션·프로필·설정·구성원·카탈로그 조회를 공유한다. 사용자/공간/필터별 키, 요청 취소·15초 제한, 잘못된 JSON 감지, 변경 요청 재시도 금지, 실패 시 입력 유지와 계정 오류의 프리뷰 저장 차단을 적용했다.
- 단위 테스트 66개, 실제 로컬 API 통합 11개 시나리오, 현황판 48개 URL×3개 폭(144건)의 응답/가로 넘침/실행 오류 검사를 통과했다. 설정 저장·새로고침·조회 실패 시 초안 유지와 템플릿 이미지/링크 내부 폼 회귀도 통과했다. [검사 기록](research/2026-12-02-architecture-test-review.md).
- 서버 전체 API는 미완성이다. 기존 디자인 프리뷰의 서버 전환, 메일 인증/재설정, RAG/ABSA, 일정/알림, S3/Outbox·운영 연동이 남는다. [API 구현·연결 현황](design/2026-12-02-api-implementation-status.md).
- 독립 읽기 전용 리뷰는 최종 커밋 대상으로 요청하며 결과 전에는 승인 완료로 표시하지 않는다.

## 2026-12-03 독립 리뷰 후속·승인된 인증 제한 (#27, #103)

- `70776ba`의 독립 리뷰는 PASS(Critical/High 없음, Medium 3·Low 6)였다. 브라우저 AbortSignal 호환성, 댓글 응답 유실/재조회 실패, 계정별 메모리 초안 보호, 삭제 공간 캐시, 전체 cursor 조회와 문서 페이지 유지 등 지적을 수정했다.
- Document의 참조자 검사를 잠금 밖에서 최대 8개 병렬로 처리하고 트랜잭션 안에서 버전/작성 권한을 재확인한다. 빌드에서 테스트를 제외하고 Vitest도 dist를 제외해 중복 집계를 제거했다. 서버 로그는 비밀값 없이 허용된 진단 코드만 남긴다.
- 팀장이 승인한 IP 총 100회/15분·로그인 IP+이메일 실패 10회/15분·비밀번호 변경 사용자별 실패 10회/15분을 Identity DB 공유 버킷으로 구현했다. 성공은 해당 실패 버킷만 초기화한다. [ADR](adr/ADR-27-auth-rate-buckets.md), [설계](design/2026-12-02-auth-rate-limit-followup.md).
- 변경 실행 단위 format/lint/typecheck/build 통과, 단위 78개·기존 실제 API 11개·후속 브라우저 4개 통과. 추가 SQL 동시성/만료/키 격리 및 실제 인증 성공 초기화·제한 검사 통과. [상세 기록](research/2026-12-02-architecture-test-review.md).
- 후속 SHA의 독립 재리뷰 결과는 대기한다. PR·push는 하지 않는다. 인프라/보안 폴더를 변경하지 않았다. 서버는 3960/4010/4020으로 유지한다.
- 전체 API 완성은 아니다. 프리뷰 전체 서버 전환, 메일 인증/재설정, RAG/ABSA, 일정·알림, S3/Outbox 등 [미완료 목록](design/2026-12-02-api-implementation-status.md)은 그대로 남는다.

## 2026-12-03 재리뷰 추가 처리 (#27, #103)

- 86d7ef5 독립 리뷰 PASS를 수신했다. 기존9건의 수정 경로는 통과했으며 새 Medium2/Low4 중 코드 범위 지적을 추가 수정했다.
- 댓글 미전달/503에서 명시적 재시도·복사·폐기와 이동 확인, 댓글 초안 세션 복원, 관련 목록 재조회, 타 계정 종료 경고 분리, 빈 다음 문서 페이지 복귀를 적용했다.
- 성공 쿠키는 실패 버킷 초기화 완료 후 기록하고 만료 행 청소는 인스턴스당 분당1회 이하로 제한한다.
- 변경 웹/Identity format/lint/typecheck/build, 단위60·API11·브라우저 후속7 통과. 상세 기록은 기존 [검사 기록](research/2026-12-02-architecture-test-review.md)의 마지막 절에 있다. 추가 수정 독립 판정은 대기한다.
- **운영 출시 차단**: 프록시 원본 IP 구분 및 위조 헤더 차단·실제 다중 인스턴스/부하 검증은 미완료. [필수 항목](design/2026-12-03-auth-production-gates.md)을 등록했고 사용자 지시대로 인프라/보안 폴더는 수정하지 않았다. PR·push 없음.

## 2026-12-03 검사·구조 정리 최종 리뷰 수신

- 구현 SHA `329110aa92c8d26a476b77b4a567bf6f4044b53e`의 독립 리뷰 `ctx_a71893185faa`는 **PASS**다. 신규 Critical/High/Medium 없음, Low 4건. 앞 절의 추가 수정 리뷰 대기는 이 결과로 종료한다.
- 리뷰어가 변경 단위 테스트60(웹55/Identity5), format/lint/typecheck, 실제 API11, 브라우저 후속7을 직접 통과했다. 이번 리뷰의 build는 미실행이며 구현자의 해당 빌드 통과 기록과 구분한다.
- Low 4건(복원 배너 상태, 비보안 환경 복사 안내, 비필수 DB 청소 실패의 인증 영향, 세션 GC 후 종료 경고)은 `claude_message.md`와 [검사 기록](research/2026-12-02-architecture-test-review.md)에 미완료 후속으로 남겼다. 모두 정적 지적이며 이번에 추가 동적 재현은 하지 않았다.
- 이번 검사·구조 정리·리뷰 요청은 완료했다. 프록시 IP 공유의 기존 Medium 위험과 운영 출시 차단은 미해결이며, 전체 API/시안 완성을 뜻하지 않는다. 인프라/보안 폴더·PR·push 변경 없음.

## 2026-12-03 요청된 Low 4건 수정 (#27, #103)

- 사용자 요청으로 앞선 최종 리뷰의 Low 4건을 구현했다. 복원 완료 후 배너 해제, 수동 복사 폴백, 비필수 청소 실패 분리, 세션 캐시 GC와 경고 계정 분리를 적용했다.
- 웹/Identity format/lint/typecheck/build, 단위62와 브라우저 후속9 통과. 실제 QueryClient 캐시 제거, cleanup 실패에도 필수 consume 호출 및 실패 전파를 확인했다. [검사 기록](research/2026-12-02-architecture-test-review.md).
- 최종 커밋의 독립 재리뷰는 대기한다. 프록시 원본 IP 운영 출시 차단·전체 API 미완료 범위는 유지하며 인프라/보안 폴더·PR·push는 변경하지 않는다.

## 2026-12-03 Low 4건 재리뷰 PASS 및 청소 로그

- `9dee242` 독립 리뷰 `ctx_07f4fbefb5cc`는 PASS(Critical/High/Medium 없음). 요청된 Low 4건 모두 해소했으며 리뷰어가 단위62·브라우저9·변경 두 단위 format/lint/typecheck를 직접 통과했다. build/API 통합/rate-limit/실제 DB 장애·운영 검사는 이번 리뷰에서 미실행이다.
- 신규 Low인 청소 오류의 진단 누락을 추가 수정했다. 허용된 DB 원인 코드 또는 UNCLASSIFIED만 경고 한 줄로 기록한다. 청소 주기에 따라 최대 분당1회이며 SQL/오류 본문/자격 증명을 기록하지 않는다.
- Identity format/lint/typecheck/test6/build 통과. 추가 로그 변경의 독립 확인은 대기한다. 프록시 운영 출시 차단은 여전히 미해결이며 인프라/보안 폴더·PR·push는 변경하지 않았다.

## 2026-12-03 Low 수정 작업 종료

- `06f1ff0` 독립 리뷰 `ctx_b0aa9d9ebe5e` PASS 수신. Identity 단위6·format/lint/typecheck 직접 통과, 로그 누락 지적 해소. 이번 리뷰의 build·실제 DB 장애·웹/부하 검사는 미실행이며 이전 실행 결과와 구분한다.
- 사용자 요청 Low 4건과 추가 청소 로그 누락 수정·커밋·독립 리뷰를 완료했다. 신규 Low는 진단 허용 코드 목록 공통화 권고(정적 판단, 현재 동작 결함 아님)로 체크리스트에 별도 기록했다.
- 마지막 결과 수신 후 변경은 문서뿐이다. 구현 승인 SHA는 `06f1ff0`. 프록시 IP 운영 출시 차단 및 전체 API 미완료 상태는 유지한다. PR·push·인프라/보안 폴더 변경 없음.

## 2026-12-03 진단 코드 공통화 및 실행 상태 재확인 (#27)

- 사용자 요청으로 진단 코드 8개의 목록과 안전한 변환을 `@papers/server`의 `safeDiagnosticCode`에 모았다. Identity 청소 경고와 공통 오류 필터에서 사용하며 로그 형식·인증 제한·HTTP 계약은 유지한다.
- server/Identity/Document format·lint·typecheck·build 및 단위23(server6/Identity6/Document11) 통과. 실제 API11·브라우저 후속9·설정 저장/새로고침을 다시 통과했다.
- 웹3960은 유지하고 최신 Identity4010·Document4020을 실행했다. 실제 서버 기능은 `/workspace`, 시안 확인은 `/pages`를 사용한다. 홈·칸반·갤러리 등 기존 프리뷰의 서버 전환은 끝나지 않았다. [주소와 기능별 현황](design/2026-12-02-api-implementation-status.md).
- `1e09175` 독립 리뷰 `ctx_4eb28270dab5` PASS 수신: 지적 없음, 기존 코드 목록 중복 Low 해소. 리뷰어가 server/Identity/Document format·lint·typecheck·test23·build를 직접 통과했다. 브라우저/API 통합·실제 DB 장애·프록시/부하 검사는 이번 독립 리뷰에서 미실행이다.
- 프록시 원본 IP 출시 차단·외부 서비스 미완료 상태는 유지한다. PR·push·인프라/보안 폴더 변경 없음. 판정 수신 후 변경은 결과 문서뿐이다.

## 2026-12-03 디자인 화면 API 전환 (최신)

- 기존 변경으로 [PR #116](https://github.com/hwaryongsunjeong/Papers/pull/116)을 develop 대상으로 생성했다(8030af6). 머지하지 않았다. 후속 변경은 `feat/fullstack/design-api-integration`에 분리했다.
- 사용자가 승인한 설계 1~3번에 따라 Identity 사용자 선호, Document 일정·문서 알림을 구현하고 로컬 SQL을 적용했다.
- 정상 로그인/가입·홈·사이드바·보드·문서·템플릿/블록·구성원/초대·캘린더·알림·검색·설정 경로를 실제 세션/API에 연결했다. 실제 권한은 관리자와 문서 업무 역할을 분리한다. 기존 샘플은 명시적 프리뷰에서만 유지한다.
- 통합14개·디자인 화면 브라우저 흐름·390px 7경로·저장 보호 회귀9개를 통과했다. 검사 범위와 미완료 서비스는 [연결 기록](research/2026-12-03-product-api-integration.md)에 명시했다.
- 웹3960·Identity4010·Document4020·격리 로컬 MySQL33071로 확인한다. 메일/RAG/ABSA/S3/Outbox/운영 프록시/영구 초안/idempotency까지 완료한 것은 아니다. 인프라·보안 폴더는 수정하지 않았다.

## 2026-12-03 실제 API 화면 리뷰 후속

- `0162641` 독립 리뷰 PASS(Critical/High 없음, Medium3·Low7)를 수신하고 초안 폐기 회귀, 전체 집계 조회, 알림 옵션 설명을 수정했다. 리소스별 쿼리·선호 저장 큐/캐시 갱신·접근 상실 선호 제외, 새 문서 명시적 생성, 보드 대상 소실 처리, 최신순 알림 커서를 반영했다.
- 세 앱 format/lint/typecheck/build·단위76, API14, 기존 저장 보호9, 실제 디자인 브라우저8 그룹 통과. 최신 서버를 3960/4010/4020에서 유지한다.
- 연결 문서 일정 ACL은 승인 정책을 유지한다. 알림 옵션의 서비스 간 전달/보관 정책, 영구 초안/idempotency, 외부 서비스/운영 프록시는 미완료다. 후속 구현 커밋의 독립 재리뷰는 요청할 예정이며 기존 PR #116 스냅샷은 변경하지 않았다.

## 2026-12-03 후속 재리뷰 PASS 및 Low 보완

- `6b8e3c8` 독립 리뷰 PASS: 이전 Medium3 해소, 신규 Critical/High/Medium 없음. 리뷰어가 5개 단위 테스트와 변경 3개 앱 format/lint/typecheck, API14·디자인 브라우저8을 직접 통과했다. build/저장 보호9는 이번 독립 리뷰에서 미실행.
- 신규 Low3 보완: 생성 전 양식 검증 오류는 재시도 활성화, POST 후 불확실 응답만 잠금 유지. 알림은 활성 탭30초/포커스 복귀 시 갱신. 존재하지 않거나 타인 소유인 알림 커서는 동일400으로 처리.
- 수정 전 빌드에서 생성 전 오류 버튼 잠금 검사를 실패시킨 뒤 수정 빌드에서 통과했다. 변경 web/Document format/lint/typecheck/test68/build, API14, 브라우저9그룹 통과. 서버3960/4010/4020 유지, 기존 PR #116 변경 없음. 추가 수정의 독립 재리뷰는 대기.

## 2026-12-03 API 화면 후속 리뷰 완료

- `def7aa4` 독립 재리뷰 `ctx_3b7b77da8cf8` PASS, 신규 지적 없음. Low3 해소를 확인했다. 리뷰어가 web/Document 단위68·format/lint/typecheck, API14·브라우저9그룹을 직접 통과했다. build·저장 보호9·수정 전 실패 재현은 이번 독립 리뷰에서 미실행이며 구현자 실행과 구분한다.
- 알림 전체 페이지의 주기 조회 비용은 이미 기록된 규모·보관 정책의 후속 과제로 유지한다. 알림 옵션 전달, 보관/기간 정책, idempotency, 운영 프록시, 메일/RAG/ABSA/S3 등 미완료 범위를 완료로 처리하지 않는다.
- 결과 수신 후 변경은 기록 문서뿐이다. 최종 구현 승인 SHA는 `def7aa44fbf2e6427c7ef0b1e0e6e9e067213b1e`. 웹3960/Identity4010/Document4020 응답을 재확인했고 PR #116과 원격 브랜치는 변경하지 않았다.

## 2026-12-10 학습 로그 대시보드 공통 구조 이전 (로컬)

- `features/learning`을 공통 구조(components·hooks·api·schemas·utils·__fixtures__)로 옮기고 최신 시안 디자인을 Tailwind·tokens.css로 이식했다. 옛 학습 로그 CSS와 model 폴더 코드는 삭제했다. 데이터는 시드 고정 가짜 로그만 쓴다.
- 서버 모드는 계약이 없어 요청하지 않고 안내만 표시한다. 필요한 계약: [계약 변경 필요 사항](design/2026-12-10-learning-dashboard-contract-needs.md) `[설계 필요]`.
- format·lint·typecheck·test(208)·build 통과, 4개 화면 크기 × 사이드바 2상태와 상태별 화면을 브라우저로 확인. 자세한 내용은 [작업 로그](research/2026-12-08-learning-dashboard-work-log.md).
- 실데이터 흔적(학습자 ID·집계 수치)이 남은 이전 브랜치 대신 `feat/fullstack/learning-dashboard-refactor`에 커밋을 새로 쌓았다. 계획·인사이트·작업 로그의 실데이터 수치는 N·x로 바꾸거나 숫자 없는 관찰로 고쳤다. 이전 브랜치는 로컬 백업으로만 남긴다. push·PR은 아직 안 함.

## 2026-12-14 학습 로그 대시보드 PR #57 검증 지적 처리

- PR #57(`feat/fullstack/learning-dashboard-refactor`)의 /verify 지적을 처리했다. 목표는 저장소 옮기기이며 파생 작업은 옮긴 뒤로 미룬다.
- M1 CSV 저장에 강의·난이도 필터 반영, M2 사용 범위·캐시 키·빈 상태·문서 생성 테스트 추가, L1 차트 색을 tokens.css 토큰으로, L2 한국어 줄바꿈(`break-keep`) 적용.
- 검증 지적(H1)에 따라 기록 문서의 수치 표현을 다시 정리했다.
- format·lint·typecheck·test(232)·build 통과(12/14 /check).
- 미룸: L3(서버 전환 때 남는 프리뷰 경로, Identity 부서 정보 필요), 대화상자 클릭 테스트(DOM 테스트 도구 도입은 ADR 필요), 히트맵 바탕 토큰, v8 기본값과 다른 5가지(작업 로그 "12/14 기획서 v8 대조").
- 다음: PR 본문 갱신, push, /verify 재실행.

## 2026-12-15 학습 로그 대시보드 PR #57 기준 맞추기 (SPEC·계약·폴더 구조)

- 사용자 작업 지시서("기존 코드가 기준과 다르면 기준에 맞춰 고친다")에 따라 범위를 넓혔다(2안). 결정 경위는 [작업 로그](research/2026-12-08-learning-dashboard-work-log.md) "12/15".
- main 반영: `git pull origin main`(merge `48e529f`). `/dashboard/learning`은 main의 redirect를 따르고, 학생 로그 화면(`/departments/service/learning-logs/students`)이 대시보드를 보여 준다(`825e111`).
- 차트: 차트 12곳(코드의 `ChartContainer` 12개)을 shadcn chart(Recharts)와 공용 `TipBox`로 바꿨다([ADR-20261212](adr/ADR-20261212-shadcn-chart-recharts.md)). 자체 툴팁 층(`ChartTipLayer`)은 지우고 차트 밖 툴팁은 shadcn `Tooltip`을 쓴다.
- **나중에 Recharts로 바꿀 후보**(지금은 HTML, ADR-20261212 예외): 학습 진도 캘린더, 강의·난이도별 성취도 열지도. Recharts에 달력·열지도 형태가 없고 칸 클릭·키보드 이동이 있다. 진행률 막대 3곳은 차트가 아니라 HTML로 둔다.
- 역할 키: 학습 화면만 `CEO`로 검사해 대표를 역할로 막지 못하던 것을 `ADMIN`으로 고쳤다(테스트 먼저 실패 확인). **팀장 확인 필요:** `docs/SPEC.md:65`와 이 트랙 `CLAUDE.md` 이름 규칙에는 아직 `CEO`가 남아 있다(계약·웹 `Role` 타입·12/14 팀 결정은 `ADMIN`).
- 계약 안내 주석이 OUTDATED OpenAPI 파일 대신 `contracts/specs/document.md`의 `GET /v2/dashboards/learning`을 가리키게 했다.
- 히트맵 바탕 `#faf7f7`은 맞는 토큰이 없어 그대로 둔다(사용자 결정, 이유는 `utils/charts.ts` 주석).
- 화면 확인: 변경 전(`8c8d848`, 임시 worktree)과 후를 4개 폭 × 사이드바 2상태 × 전체·학습자 보기에서 비교했다. 위치·가로 넘침·콘솔 오류 차이 없음, 툴팁 5종류 확인. 트리맵은 상자 배치만 달라져 받아들였고, 레이더 눈금 겹침과 막대 카드 모양은 변경 전에 맞춰 고쳤다. 완료율 차트의 값·눈금 겹침과 768px의 표 넘침은 변경 전부터 있던 것이다.
- 실행한 테스트(대상만): `chartData`·`learning` 28개, `useLearningDashboard` 9개 통과. 미실행: `/check`(format·lint·typecheck·전체 test·build), `/verify`.
- 계약 PR로 따로(`[설계 필요]`): 기간 필터 값, 대시보드 응답 모양, 스키마 위치·snake_case, 프리뷰 쓰기의 `useApiMutation`.
- 다음: PR 본문 갱신, `/check`, push, 새 세션에서 `/verify`.
- `/check`(12/15, `e3167ac`): format·lint·typecheck·test(58파일 345개)·build 5개 통과. 바로 위의 "미실행"은 그 전 상태다.
- 3차 `/verify`(head `1a86e76`): Critical·High 없음. M1 300줄 넘는 차트 파일 2개는 `BarCharts.tsx`의 세로 막대 칸 차트(`Columns`·`StalledCard`·`ScoreDistCard`)를 `ColumnCharts.tsx`로, `LineCharts.tsx`의 활동량 차트를 `ActivityChart.tsx`로 나눠 고쳤다. 코드 내용은 그대로이고 `countConfig`만 export했다. L1은 이 항목에, L2는 12/08 항목에 덧붙였다.
- 확인: learning 컴포넌트 중 가장 긴 파일 272줄(`wc -l`, `scripts/refactor-metrics.mjs`의 300줄 초과 목록에 learning 없음). 옮긴 코드는 나누기 전과 줄 단위로 같다(import·export 제외). 대상 테스트 learning 5파일 56개 통과. 개발 서버에서 전체·학습자 보기 렌더 확인.
- 새로 본 것: 퀴즈 기록이 있는 학습자 보기에서 콘솔 경고 1건(점수 데이터의 `in` 값이 화면 요소 속성으로 넘어간다는 React 경고). 나누기 전(`9500c01`)에도 같다. 차트 전환 전(`8c8d848`)에도 있었는지는 확인하지 않았다. 처리 방식은 사용자 결정 대기.
- 미실행: 이번 변경의 `/check`, `/verify`.
- 다음: `/check`, push, PR 본문 갱신, 새 세션에서 `/verify`.
- `/check`(12/15, `cc41c31`): format·lint·typecheck·test(58파일 345개)·build 5개 통과.
- 콘솔 경고 고침(사용자 결정 가안): 원인은 Recharts `Line`이 점이 하나뿐인 선에 점을 그리면서 데이터 필드 중 SVG 속성 이름과 같은 `d`·`in`을 점 요소에 붙이는 것이었다(`recharts/lib/component/Dots.js`, 화면 DOM에서 `<circle class="recharts-line-dot" d="51">` 확인). 점수 차트 행 필드를 `d`→`day`, `in`→`inRange`로 바꿨다. 테스트를 먼저 고쳐 실패를 본 뒤 통과시켰다.
- 확인: learning 대상 테스트 5파일 56개 통과. 개발 서버에서 퀴즈 점이 하나뿐인 학습자 2명·여러 개인 학습자·전체 보기에서 콘솔 경고 0, 경로가 아닌 요소의 `d`·`in` 속성 0, 기간 안·밖 점 색 정상.
- 미실행: 이번 변경의 `/check`, `/verify`.
- 다음: `/check`, push, PR 본문 갱신, 새 세션에서 `/verify`.
- `/check`(12/15, `91f620e`): format·lint·typecheck·test(58파일 345개)·build 5개 통과. 바로 위의 "미실행: `/check`"는 그 전 상태다.
- 다음: push, PR 본문 갱신, 새 세션에서 `/verify`.
- 4차 `/verify`(head `3cb9132`): Critical·High 없음. 3차 M1·L1·L2와 점수 차트 필드 이름 변경 확인. 새 지적 M1: 중간 커밋 `0454891`에 외부 공유 페이지 주소가 남아 있다(`1a86e76`에서 지움, HEAD에는 없음).
- 4차 M1 처리(사용자 결정 가안, 검증자 수정안): 그 페이지를 머지 전에 삭제했다(조회 "not found"·목록에 없음 두 가지로 확인). PR 본문에 "Squash and merge" 요청과 이유를 넣었다. 브랜치 이력 다시 쓰기(force push)는 하지 않는다. PR 기록에 남는 커밋은 머지 뒤 GitHub 지원팀 요청 목록에 더한다.
- 다음: 기록 커밋 push, 팀장 squash merge.
- 팀원 리뷰(`maru-dev4905`, 12/15, `b6ec02b` 기준) 7건: 가짜 데이터 스크립트와 개발 서버 화면 두 가지로 7건 모두 리뷰 수치 그대로 재현했다. 원인은 `c78fdf0`(12/10 데이터 계산)과 `4b5b473`(12/14 버튼 조건)이며 12/15 작업에서 생긴 것은 없다.
- 리뷰 1~5번 수정(사용자 결정 가안). 리뷰의 재현 조건으로 회귀 테스트 5개를 먼저 써서 실패(45 vs 10, 13 vs 8 등)를 본 뒤 고쳤다.
  - 1: CSV·통합본은 선택 범위(학습자 선택 시 그 학습자)에 로그가 0건이면 막는다. 통합본 만들기를 누를 때 다시 확인한다. 학부모용 조건은 그대로.
  - 2: 학습자 요약에 실제 활동 칸(주차·트랙·난이도·실제 기기)을 더해 활동 학습자·후보 목록을 CSV 고유 학습자와 맞췄다.
  - 3: 콘텐츠 기록에 첫 완료일을 더해 완료를 첫 완료일이 속한 기간에만 센다(완료 학습자 목록, 개인 화면 완료율·도넛·강의별 진도).
  - 4·5: 학습자 상세에 날짜별·콘텐츠별 이벤트를 더해 개인 트리맵·산점도·학습 이벤트 KPI를 기간·트랙·난이도에 맞췄다. 학습자를 고르면 기기 필터는 화면·CSV·통합본 모두 쓰지 않는다(`effectiveFilter`).
  - 스키마 변경 필드는 `design/2026-12-10-learning-dashboard-contract-needs.md` §5-5에 적었다. `utils/learner.ts`는 352줄이 됐다(300줄 기준은 컴포넌트 대상).
- 확인: learning 대상 테스트 5파일 61개 통과. 개발 서버에서 리뷰 조건(1주차 고급 10명, 1주차 iOS 20명, learner110+Android 93건·기기 "전체 기기" 잠김, learner001 1주차 CSV·통합본 꺼짐·학부모용 켜짐, 1주차 완료 5명, 통합본 대화상자 로그 건수) 확인.
- 미룸: 리뷰 6번(54점 구간)·7번(신뢰도 중복), 리뷰에 없던 활동 추이 문장 "이후 주차도 0명"(가장 큰 감소가 끝에서 두 번째 주일 때). 리뷰어 답글로 알린다.
- 미실행: 이번 변경의 `/check`, `/verify`.
- 다음: `/check`, push, PR 본문·리뷰 답글, 새 세션 `/verify`, 리뷰어 재확인.
- `/check`(12/15, `86207d7`): lint·typecheck·test(58파일 350개)·build 통과, **format 실패**(3개 파일, 손으로 맞춘 서식이 Prettier와 다름). 사용자 결정대로 손으로 고쳤다(`prettier --write` 미사용). `LearningDashboard.tsx`는 Prettier 모양이면 302줄이라 버튼 상태를 `acts` 객체로 읽게 바꿔 298줄로 맞췄다. 동작 변화 없음: learning 테스트 61개 통과, 화면에서 리뷰 조건(1주차 고급 10명, learner001 1주차 버튼, 통합본 로그 건수) 다시 확인. 다음: `/check` 재실행.
- `/check`(12/15, `9e9f384`): format·lint·typecheck·test(58파일 350개)·build 5개 통과. 다음: push, PR 본문·리뷰 답글, 새 세션 `/verify`, 리뷰어 재확인.
- push(12/15, `e934b9a`), PR 본문 갱신(팀원 리뷰 반영·12/15 테스트), 리뷰어 답글(1~5번 수정, 6·7번과 활동 추이 문장은 미룸)을 올렸다(사용자 확인 뒤).
- 5차 `/verify`(새 세션, head `e934b9a`): Critical·High 없음. 리뷰 1~5번 수정 확인. 새 지적 M1: 개인 화면 "멈춘 지점"이 최고 단계 기준(`c[1] < 3`)이라 도넛(기간 안 첫 완료)과 미완료 수가 다르다. L1: 학습자 후보 목록(필터 바, 학부모용 검색)이 `effectiveFilter`를 쓰지 않아 학습자+기기 조건에서 후보가 줄어든다. 가짜 데이터 스크립트로 둘 다 재현했다(learner110 1주차 도넛 미완료 4 vs 카드 2, 후보 137 vs 150).
- 5차 M1·L1 수정(사용자 결정 가안). 검증자 수정안(`!isDone`만 바꾸기)은 진도 값이 전체 기간 최고값이라 나중에 완료한 콘텐츠가 90~100% 칸에 들어가 다른 안을 골랐다.
  - M1: `contentDaily`에 그날 최고 진도를 더하고, 멈춘 지점을 "기간 안에 완료하지 않은 콘텐츠 + 기간 끝까지의 최고 진도"로 센다. 계약 요구 §5-5에 적었다.
  - L1: 후보 목록 두 곳에 `effectiveFilter`를 넘긴다. `LearningDashboard.tsx` 298줄 그대로.
  - 테스트 먼저: 원본 로그로 칸을 직접 세는 회귀 테스트를 더해 실패를 본 뒤 고쳤다. L1 단언(137 vs 150)은 함수 차이를 적은 것이라 고치기 전에도 통과한다. 호출 위치는 DOM 테스트 도구가 없어 화면으로 확인했다.
  - 확인: learning 테스트 5파일 62개 통과. 스크립트로 600개 조합(학습자 150명 × 기간 4개)에서 `도넛 완료 + 미완료 = 전체` 어긋남 0. 화면에서 learner110 1주차(도넛 미완료 4, 막대 2·1·1)와 learner005 2–4주차(미완료 2, 막대 1·1)가 스크립트 값과 같고, learner110+Android에서 필터 바·학부모용 검색 모두 learner109가 나온다.
  - 남는 점: 기간 전에 완료하고 기간 안에 다시 활동한 콘텐츠는 도넛 기준으로 미완료라 90~100% 칸에 들어간다. 가짜 데이터에는 0건이라 화면으로 보지 못했다.
- 미실행: 이번 변경의 `/check`, `/verify`(빠른 확인으로 `tsc --noEmit` 한 번, Prettier 출력 비교만 함).
- 다음: `/check`, push, PR 본문 갱신, 새 세션 `/verify`, 리뷰어 재확인, 팀장 squash merge.
- `/check`(12/15, `6196753`): format·lint·typecheck·test(58파일 351개)·build 5개 통과. 바로 위의 "미실행: `/check`"는 그 전 상태다. 다음: push, PR 본문 갱신, 새 세션 `/verify`, 리뷰어 재확인.
- push(12/15, `b4f4a71`)와 PR 본문 갱신(5차 `/verify` 반영 절, 12/15 테스트, 가장 긴 컴포넌트 줄 수를 298줄로 정정)을 사용자 확인 뒤 올렸다.
- 6차 `/verify`(새 세션, head `b4f4a71`): Critical·High·Medium·Low 지적 없음. 5차 M1·L1 수정 확인, 검사 5개 재실행 통과(351개), 새 회귀 테스트가 고치기 전 `learner.ts`에서 실패하는 것을 검증자가 직접 확인했다. 참고 의견: 기간 전에 완료하고 기간 안에 다시 활동한 콘텐츠의 표시는 계약 PR에서 완료 기준을 정할 때 함께 본다(머지 뒤 할 일).
- 이 기록 커밋은 문서만 바꾼다. 검증한 코드는 `b4f4a71`과 같다(사용자 결정 가안: 리뷰어 재확인 전에 기록을 올림).
- 다음: 리뷰어 재확인, 팀장 squash merge.
- 기록 커밋 `3b5ecc0`을 push하고 PR 본문 v8(6차 `/verify` 결과, 그 뒤 커밋은 기록 md만)을 올렸다(12/15, 사용자 결정 가안).
- 리뷰어 재확인 요청 답글을 PR #57에 올렸다(12/15, 코멘트 7730424716). 팀이 이미 퇴근한 뒤라 지금 올리기(가안)와 내일 아침 올리기(나안), 말로 전하기(다안) 중 사용자가 가안을 골랐다.
- 이 기록은 로컬 커밋만 했다(사용자 결정). push는 리뷰 대응 때 다른 변경과 함께 하거나 머지 전에 따로 확인한다.
- 다음: 리뷰어 재확인(12/16 예상), 팀장 squash merge.
- 리뷰어 재리뷰(12/16, `maru-dev4905`, review 6363727688, head `3b5ecc0`): Medium 3건. 가짜 데이터 스크립트로 3건 모두 리뷰 수치 그대로 재현했다(1주차 Web 완료 이벤트 0건인데 목록 2명, learner119 KPI ▲ 193.5% vs 실제 −34.8%, learner110 표 0062·0083 완료·100% vs 기간 끝 50%·0%). 2번은 12/15 `99c0916`에서 분자만 필터를 넣어 생겼고, 1·3번은 12/10 `c78fdf0`부터 있었다.
- 재리뷰 3건 수정(사용자 결정: 범위 가안 3건 모두 머지 전, 1번 가안, 3번 가안).
  - 1: 날짜별 기록에 기기, 콘텐츠 기록에 첫 완료 기기를 더해 기기 필터가 있으면 완료 목록의 시작(그 기기로 기간 안에 학습)·완료(첫 완료 기기)를 그 기기로 센다.
  - 2: 학습 이벤트 KPI 평균을 "기간 안에 같은 강의·난이도로 활동한 학습자 1인당 이벤트 수"로 바꿨다(리뷰어 수정안). 여러 주를 고를 때 쓰던 "주별 평균의 합"도 이 값으로 바뀐다.
  - 3: 날짜별 기록에 그날 최고 단계를 더해 콘텐츠 표와 강의별 진도 카드를 기간 끝 기준으로 계산한다(단계·진도는 기간 끝까지의 최고값, 학습 기간·이벤트 수는 기간 안 값). 표 정렬도 기간 안 마지막 학습일 순으로 맞췄다(화면 확인 중 찾음, 테스트 먼저).
  - 스키마 변경은 contract-needs §5-5에 적었다. `utils/learner.ts` 361줄(300줄 기준은 컴포넌트 대상).
- 확인: 회귀 테스트 3개를 먼저 써서 실패를 본 뒤 고쳤다(원본 로그로 기댓값을 직접 셈). learning 테스트 5파일 65개 통과. 개발 서버 화면: 1주차 Web 완료 목록 비어 있음, 1주차 iOS 4명이 스크립트 값과 같음, learner119 "3건 ▼ 34.8%", learner110 표 0062 "학습 중 50%"·0083 "시작 0%"·날짜 순. 콘솔 오류 0. 확인 뒤 개발 서버를 껐다.
- 새로 본 점(이번 범위 밖, 사용자에게 알림): 전체 보기 도넛·완료율은 "처음 기록된 주·기기" 조합 기준이라 1주차 Web 도넛은 완료 14, 완료 목록은 0명이다. 12/10부터의 기준이고 목록 카드에 안내 문구가 있다.
- 미실행: 이번 변경의 `/check`, `/verify`(빠른 확인으로 `tsc --noEmit`, Prettier 출력 비교만).
- 다음: `/check`, push, PR 본문 갱신, 리뷰어 답글, 새 세션 `/verify`, 리뷰어 재확인, 팀장 squash merge.
- 전체 보기 도넛·완료율과 완료 목록의 숫자 차이(사용자 결정 가안): 이번 PR에서는 고치지 않고, 리뷰어 답글과 PR 본문에 차이와 이유를 밝힌다. 머지 뒤 계약 PR에서 완료 기준과 함께 정한다. 다른 안은 머지 전에 전체 보기 집계 기준 변경(나안), 답글 없이 머지 뒤로만(다안)이었다.
- `/check`(12/16, `32fdeda`): format·lint·typecheck·test(58파일 354개)·build 5개 통과. 바로 위의 "미실행: `/check`"는 그 전 상태다. 다음: push, PR 본문·리뷰어 답글, 새 세션 `/verify`, 리뷰어 재확인.
- push(12/16, `c00b1eb`)와 PR 본문 v9(리뷰어 재리뷰 반영 절, 전체 보기 도넛 차이, 12/16 테스트)를 사용자 확인 뒤 올렸다. 리뷰어 답글은 `/verify` 결과를 본 뒤 올리기로 했다(사용자 결정 나안: 리뷰어에게 검증까지 끝난 상태로 한 번에 알림).
- 7차 `/verify`(새 세션, head `c00b1eb`): Critical·High 없음, Low 1건. 재리뷰 1~3 수정을 테스트 되돌리기(고치기 전 코드에서 3개 모두 실패)와 넓은 조건 탐침으로 확인했다. L1: 기간 안 활동이 없는 콘텐츠(기간을 건너뛴 콘텐츠)가 개인 콘텐츠 표에서 전체 기간 학습일을 보여 주고 맨 위로 정렬된다. 가짜 데이터에는 0건이라 화면에는 나타나지 않는다.
- 7차 L1 수정(사용자 결정: 이 구현 세션에서, 가안). 검증한 세션도 고치려 했으나 검증 스킬 규칙("코드를 수정하지 않는다")과 같은 작업 폴더를 쓰는 문제로 이 세션에서 고쳤다. 행은 남기고(도넛 전체 수와 같게) 학습 기간을 비워 "기간 안 활동 없음"으로 표시하며, 정렬에서 맨 뒤로 보낸다. 다른 안은 행 빼기(나안: 도넛·강의별 진도와 개수가 달라짐), 기간 끝까지 날짜 표시(다안: 한 행 안에서 기준이 섞임)였다.
- 확인: 가짜 상세 기록 복사본에서 한 콘텐츠의 가운데 주를 비운 회귀 테스트를 먼저 써서 실패를 본 뒤 고쳤다. learning 테스트 5파일 66개 통과. 검증자와 같은 조건(learner110, 5주차)을 스크립트로 재현해 CONTENT_0077이 학습 기간 없이 이벤트 0건으로 맨 뒤, 표 4행 = 도넛 전체 4. 화면은 보통 경우만 확인(learner110 1주차 표가 고치기 전과 같음, 5주차 정상, 콘솔 오류 0). 표의 "기간 안 활동 없음" 문구는 가짜 데이터에 경우가 없고 DOM 테스트 도구가 없어 확인하지 못했다.
- 미실행: 이번 변경의 `/check`, `/verify`(빠른 확인으로 `tsc --noEmit`, Prettier 출력 비교만).
- 다음: `/check`, push, PR 본문 갱신, 새 세션 `/verify`, 리뷰어 답글, 리뷰어 재확인, 팀장 squash merge.
- `/check`(12/16, `8e789b4`): format·lint·typecheck·test(58파일 355개)·build 5개 통과. 바로 위의 "미실행: `/check`"는 그 전 상태다. 다음: push, PR 본문 갱신, 새 세션 `/verify`, 리뷰어 답글.
- push(12/16, `3378b13`)와 PR 본문 v10(7차 L1 처리, 12/16 테스트)을 사용자 확인 뒤 올렸다.
- 8차 `/verify`(새 세션, head `3378b13`): PR 단독은 문제없음(7차 L1 수정 확인, 검사 5개 통과). **H1(머지 차단)**: main #140(`d92bc24`) 이후 `ProductProvider`가 로그인 세션이 있으면 문맥 없이 화면만 그려 `useProduct()`가 null이 되고, 학습 화면이 로그인한 서비스팀 사용자에게 프리뷰(가짜 데이터)로 뜬다. 충돌 없이 병합되고 기존 테스트가 이 경계를 mock해서 어떤 검사도 잡지 못했다.
- 병합 전 확인(사용자 요청): 충돌 없음, 함께 바뀐 파일은 트랙 STATUS 하나(위·아래로 나뉨), 학습 화면이 쓰는 공용 코드 중 main이 바꾼 것 5개(H1 원인 2개, 역할·부서 값은 그대로), 병합 상태 format 실패는 main의 `users-v2.test.ts`(Prettier 출력과 직접 비교).
- main 병합(사용자 결정, `386244e`): 로컬 병합, 트리가 미리 계산한 결과와 같고 main 대비 PR 변경 파일은 그대로 52개. `pnpm install --frozen-lockfile --offline`과 `@papers/schemas` 빌드(저장소 파일 변경 없음).
- H1 수정(검증자 수정안, 대표·LAB팀 표시는 사용자 결정 가안): `useLearningScope`가 로그인 세션이 있으면 서버 모드(`userId`=세션 사용자, 계약 전이라 요청 안 함, `?preview=` 무시)로 본다. 허용 판정은 세션의 역할·부서로 해 대표·LAB팀은 지금의 차단 화면을 본다(나안은 모두 "연결하고 있어요"). 세션이 없을 때만 프리뷰.
- 확인: 실제 `ProductProvider`·`usePreviewIdentity` 아래에서 로그인 상태만 mock한 회귀 테스트(`hooks/useLearningScope.session.test.tsx`) 7개를 먼저 써서 6개 실패를 본 뒤 고쳤다. learning 테스트 6파일 73개 통과. 개발 서버: 기본 모드에서 로그인 없이 열면 가짜 데이터 없이 Identity 연결 안내, `NEXT_PUBLIC_IDENTITY_API_MODE=legacy`에서 프리뷰 대시보드(learner119 "3건 ▼ 34.8%", 카드 15개)와 `?preview=empty` 정상, 콘솔 오류 0. 실제 로그인 화면(서버 모드 안내·차단 화면)은 Identity 백엔드와 계정이 없어 보지 못했다.
- 병합 뒤 로컬 화면 확인은 `NEXT_PUBLIC_IDENTITY_API_MODE=legacy`로 띄워야 한다(실행 명령에만 붙이고 `.env`는 건드리지 않음).
- 미실행: 이번 변경의 `/check`, `/verify`(빠른 확인으로 `tsc --noEmit`, Prettier 출력 비교만). 병합 상태의 `/check` format은 main의 `users-v2.test.ts` 때문에 실패할 것으로 예상된다.
- 다음: `/check`, push(병합과 H1 수정을 함께), PR 본문 갱신, 새 세션 `/verify`, 리뷰어 답글, 리뷰어 재확인, 팀장 squash merge.
- `/check`(12/16, `ecdcba6`, main 병합 상태): lint·typecheck·test(67파일 387개)·build 통과, **format 실패(exit 1)**. 실패 파일은 `src/features/account/api/users-v2.test.ts` 하나이고 main과 내용이 같으며 main 버전도 Prettier 출력과 다르다(이 PR과 무관, 다른 사람 파일이라 고치지 않음). 다음: push(병합과 H1 수정 함께), PR 본문 갱신, 새 세션 `/verify`.
- push(12/16, `be3ac75`, main 병합과 H1 수정 함께)와 PR 본문 v11(8차 `/verify` 반영 절, 12/16 테스트와 format 실패 설명)을 사용자 확인 뒤 올렸다.
- 9차 `/verify`(새 세션, head `be3ac75`): Critical·High 없음, Low 1건. H1 수정 확인(고치기 전 코드에서 새 테스트 7개 중 6개 실패, 검증자 화면 렌더에서 서비스팀은 "연결하고 있어요", 대표·LAB팀은 차단 화면). 검사는 lint·typecheck·test(387개)·build 통과, format은 main의 `users-v2.test.ts`만 실패.
- 9차 L1: 학습 화면의 상태 안내 두 개("권한 없음", "연결하고 있어요")가 대시보드 루트 밖에서 그려지고 공통 `StatusPanel`에도 `break-keep`이 없어 한국어가 단어 중간에서 줄바꿈될 수 있다(검증자·구현자 모두 화면으로는 확인하지 못함, 기능·데이터 영향 없음).
- 9차 L1 처리(사용자 결정 다안): 이번 PR에서는 고치지 않고 머지 뒤 처리 목록에 넣으며, PR 본문과 리뷰어 답글에 밝힌다. 머지 뒤에는 공통 `StatusPanel`에 `break-keep`을 넣는 작은 별도 PR(팀장 승인, 같은 패널을 쓰는 다른 화면 19곳 함께 확인)을 제안한다. 다른 안은 학습 화면 안에서 감싸기(가안: 정렬이 틀어질 위험, 300줄 제한, 재검증 필요), 지금 공통 PR(나안)이었다. 선택 기준은 "문제 발생 최소화"였다.
- 다음: PR 본문 갱신(L1 미룸), 리뷰어 답글(재리뷰 1~3, 7차 L1, 8차 H1·main 병합, 도넛 차이, 9차 결과), 리뷰어 재확인, 팀장 squash merge.
- 12/16 사용자 확인 뒤: PR 본문 v12(9차 /verify 결과 절, L1 머지 뒤), 기록 커밋 push(head `3d85f05`, 문서 2개만), 리뷰어 재확인 요청 답글(재리뷰 1~3, 7차 L1, 8차 H1·main 병합, 9차 결과, 고치지 않은 두 가지)을 올렸다. 다음: 리뷰어 재확인, 팀장 squash merge.
- **PR #57 머지(12/16 06:22 UTC):** 리뷰어가 Squash and merge로 머지했다(main `a2e4595`, 학습 화면 코드·트랙 문서가 PR head `3d85f05`와 같음). 승인 리뷰 기록 없이 머지됐다. 답글을 올렸다는 바로 위 기록은 머지 뒤라 이 기록 PR로 따로 올린다.
- 머지 뒤 남은 일: 계약 PR(전체 보기 도넛과 완료 목록의 완료 기준, 기간 전 완료 콘텐츠 표시, 서버 전환 때 남는 프리뷰 경로), 리뷰 6·7번과 활동 추이 문장, 공통 파일 제안(`StatusPanel` 줄바꿈, 히트맵 바탕 토큰, 대화상자 테스트 도구 ADR, 모두 팀장 승인), 미룬 UI와 v8 기본값 차이. 9차 /verify 때 실패한 main의 `users-v2.test.ts` format은 main에서 고쳐졌다.
- 기록 PR(사용자 결정 나안): 위 두 기록은 별도 기록 PR 없이 다음 fullstack PR에 함께 넣기로 했고, 12/16 UI 정렬 PR에 넣었다(사용자 결정 가안).

## 2026-12-16 학습 로그 대시보드 UI를 강좌 로그 화면에 맞추기 (`feat/fullstack/learning-dashboard-ui-alignment`)

- 사용자 요청 "학습 로그 대시보드 ui 수정을 할 건데 프론트엔드 담당자 ui 기준으로 작업해". 기준(사용자 확인): 담당자 `maru-dev4905`, SPEC 디자인 절(`--pb-*` 토큰, shadcn, GSAP 모션, AI가 만든 티 없애기), 같은 "로그" 메뉴의 강좌 로그 화면. 범위 가안(사용자 결정): 점검 결과를 보여 주고 고칠 항목은 사용자가 고른다.
- 점검(코드 비교 + 1440px 화면 비교): AI가 만든 티(느낌표·인사말 제목·영문 대문자 라벨·장식 그라데이션), 직접 쓴 hex 색은 0건이라 그대로 뒀다. 다른 점 8개와 필터 칸 모양(9번)을 찾았다.
- 고친 것(사용자 결정 "1~6과 8", 9번 가안):
  - 1 머리말: 경로 표시를 지우고 공통 `PageTitle`(26px), 요약 줄은 달력 아이콘이 있는 기간 칩으로. 머리말은 새 파일 `DashboardHeader.tsx`로 나눴다(사용자 결정 가안, 300줄 제한).
  - 2 등장 모션: 공통 `useEnter`(움직임 줄이기 설정 존중).
  - 3 요약 지표: 떨어진 카드 4개 → 테두리 하나 안의 지표 띠(추이선 유지, 768px 이하 2칸).
  - 4 카드: 테두리 옅게, 그림자 없음(강좌 로그 `Panel`과 같음).
  - 5·9 필터: 칸을 공통 `FormSelect`로 바꿔 회색 바탕·테두리 없음, 필터 줄 그림자·세로 구분선 제거. 글자가 작아지고 칸반 보드 필터(`OptionSelect`)와 모양이 달라지는 점은 PR 본문에 밝힌다.
  - 6 간격: 영역 간격 24px, 아래 여백 40px(폭 1320px 유지).
  - 8 용어: 화면 문구 "트랙" → "강의"(26곳, 학부모용 미리보기 문장 포함). 데이터 이름 `track`, 주소 값 `?track=`, 코드 주석은 그대로.
  - 더해서(사용자 결정): 768px에서 필터가 접힐 때 기간 칸 사이 "–"가 혼자 남던 것을 시작·끝 주와 한 묶음으로.
- 고치지 않은 것: 7번 카드 설명 문구 줄이기(문구마다 기준 설명을 담고 있어 따로 하나씩 보며 정하기로 함). 공통 파일(`PageTitle`, `useEnter`, `FormSelect`, `tokens.css`, `pageLayouts`)은 가져다 쓰기만 했다.
- 확인: "강의 간 차이" 테스트를 먼저 써서 고치기 전 실패를 봤다. 학습 테스트 6파일 74개 통과, `tsc --noEmit` 통과. 화면 1440px에서 제목 26px(담당자 화면과 같음)·콘솔 오류 0, 768px에서 지표 띠 2칸 접힘, 개인 화면 기기 필터 잠김 유지, 키보드로 난이도 칸 열고 고르기(주소 `?level=advanced`, 포커스 복귀). 남은 "트랙"은 코드 검색과 화면 글자 검색 모두 주석·데이터 이름뿐.
- 확인 못 한 것: 등장 모션은 캡처로 보이지 않음(움직임 줄이기는 공통 훅 코드로만 확인), 호버 툴팁 안 문구는 코드 검색으로만 확인.
- `/check`(12/16, `a1f089c`): format·lint·typecheck·test(67파일 388개)·build 통과.
- 다음 브랜치: 통합본·학부모용 문서 양식(`feat/fullstack/learning-report-forms`)은 이 브랜치 위에서 시작했다. STATUS 끝 충돌을 미리 막으려고 이 기록 커밋 위로 옮긴다(사용자 결정).
- push·PR(12/16, 사용자 확인 뒤): 이 브랜치 하나만 push했고(head `69de220`), PR #160 `style(fullstack): align learning dashboard UI with course log screen`을 main으로 만들었다(파일 20개, GitHub에서 머지 가능 상태). 본문에 9번 필터 칸의 글자 크기·칸반 보드와의 차이, 7번 미룸, PR #57 기록 포함, 뒤따를 문서 양식 PR을 밝혔다. 리뷰어는 사용자 결정으로 `maru-dev4905`를 지정했다.
- `/verify`(새 세션, head `fba8839`, PR 코멘트 issuecomment-7765990020): Critical·High 없음, Medium 2·Low 1. 검사 5종 재실행 통과(test 388개).
  - M1: 지표 띠 2칸 배치(루트 520~800px)에서 4번째 칸 위 구분선이 빠짐(`i % 2 === 1` 조건이 3번 칸에도 `border-t-0`).
  - M2: 등장 모션을 서버가 이미 그린 루트에 걸어, 열 때 머리말이 보였다 사라졌다 다시 나타남(`use-enter` 주석이 경고한 경우).
  - L1: 필터 줄 그림자는 옅게 줄였을 뿐인데 PR 본문·위 기록에 "없앴다"고 적음(기록 오류). 참고: 머리말 요약에서 강의 수가 빠진 점이 PR 본문에 없음.
- 처리(사용자 결정 "추천대로"):
  - M1: 구분선 계산을 `kpiCellBorders`로 빼고 위 구분선 제거를 1번 칸에만 적용. 테스트 먼저(고치기 전 1개 실패 확인 → 통과). 화면 계산값: 768px에서 아래 줄 두 칸 모두 위 1px, 1440px·480px는 그대로.
  - M2: 모션을 데이터가 준비된 뒤 클라이언트에서 붙는 본문(`EnterOnMount`)으로 옮김. 머리말은 움직이지 않는다. 다른 안(강좌 로그처럼 준비 전 루트를 그리지 않기)은 구조 변경이 크고 문서 양식 브랜치와 같은 파일이라 고르지 않음. 서버 HTML에는 머리말·뼈대만 있고 필터는 없음(curl). 프레임별 투명도 2회 측정: 머리말 내내 1, 본문만 0 → 1.
  - L1: 코드는 그대로(고정된 필터 줄이 스크롤 때 본문과 구분되도록 둔 옅은 그림자). 위 12/16 기록의 "그림자 제거"는 "그림자를 옅게 줄임"이 맞다. PR 본문도 고치고 강의 수가 빠진 점을 적는다.
  - 확인: learning 테스트 파일에서 새 테스트 2개 통과, `tsc --noEmit` 통과, 바꾼 파일을 읽어 안 쓰는 import 없음 확인(`useCallback` 하나를 지움). Prettier `--check`를 바꾼 파일 3개에 돌렸다(검사는 `/check`로만이라는 규칙을 벗어난 실행, `/check`를 대신하지 않음). 확인 못 한 것: 움직임 줄이기 설정을 켠 브라우저(공통 훅 코드로만), 프로덕션 빌드의 화면.
- 추가 점검(사용자 지시 "한 번에 꼼꼼하게"): 본문을 감싼 뒤에도 필터 줄이 스크롤 때 위에 붙음(스크롤 0·800·2000에서 top 44px 유지), 영역 간격 그대로, lint 설정에 컴포넌트 파일의 함수 내보내기를 막는 규칙 없음. 문서 양식 브랜치를 옮길 때 충돌 시험: `learning.test.ts` 한 곳(양쪽이 테스트를 덧붙임), `LearningDashboard.tsx`·STATUS는 자동 병합.
- `/check`(12/17, `1ab20a0`): format·lint·typecheck·test(67파일 390개)·build 모두 통과. 파일 수정 없음.
- 다음: 사용자 확인 뒤 push·PR 본문 v2, 문서 양식 브랜치를 새 끝 위로 옮기고 `learning.test.ts` 충돌 풀기, 새 세션 `/verify` 재실행(선택), 담당자 리뷰.
- #160 머지(12/17 00:57 UTC): 리뷰어 `maru-dev4905`가 squash 머지했다(main `de9dba4`). 머지 내용은 PR head `c068037`의 변경과 같다(`git diff`로 확인). 그보다 먼저 담당자 #162(`ed4d550`)가 머지되어 학습 보고서 서버 생성 경로가 생겼다(아래 12/17 절).

## 2026-12-16 학습 로그 통합본·학부모용 문서 양식 (`feat/fullstack/learning-report-forms`)

- 사용자 요청 "통합본 문서, 학부모용 문서 템플릿 만들어". 범위는 나안(사용자 결정): 만들기 대화상자 미리보기 + 칸반 확정 열 저장 + 문서 화면·대표 보고함 표시. 담당자의 과목 분석 리포트(`lms_course`)와 같은 방식이다. 다른 안은 문서 모양만(가안), 서버 계약까지(다안)였다.
- 브랜치(사용자 결정 가안): UI 정렬 브랜치 HEAD `a1f089c`에서 새로 만들었다. PR은 UI 정렬 PR이 머지된 뒤 올린다.
- 스냅샷: `learning/utils/reports.ts`(Zod `learningReportSchema`, 통합본·학부모용 계산). 문서: `SummaryReportDocument`·`ParentReportDocument`(부품 `ReportParts`, 담당자 `CourseReportDocument`와 같은 표지·요약 칸·표 모양), 문서 화면·보고함용 `LearningReportView`(스냅샷이 깨지면 제목·본문만).
- 만들기: 대화상자가 만들 문서를 그대로 보여 주고, "만들기"를 누르면 저장소에 확정 문서로 넣은 뒤 문서 화면으로 간다. 예전의 "프리뷰라 저장하지 않음" 생성 함수는 지웠다. 통합본은 CSV와 같은 범위·필터, 학부모용은 그 학습자의 전체 기간 로그로 계산한다.
- **담당자(부서 문서) 파일 수정, PR에 밝힐 것:** `department/schemas/board.ts`(`learningReport` 필드), `department/hooks/useDepartmentDocuments.ts`(`createLearningReport`), `department/components/DepartmentDocumentViewer.tsx`·`home/components/ExecutiveReports.tsx`(학습 문서 분기). 보고함 요약은 문서 본문을 그대로 써서 `reportPresentation.ts`는 고치지 않았다.
- 계약: [계약 필요 문서](design/2026-12-10-learning-dashboard-contract-needs.md) §6에 스냅샷 모양과 결정할 것 3가지(스냅샷을 누가 만드는지, 저장 필드, 통합본 학습자 표 길이)를 적었다. `contracts/`는 바꾸지 않았다.
- 확인: `tsc --noEmit` 통과, 대상 테스트(learning·department·course-logs·home) 16파일 193개 통과, 바꾼 파일 15개 Prettier 출력과 같음. 개발 서버(1440·390px): 통합본·학부모용 대화상자 → 만들기 → 문서 화면 이동, 동의 없음 안내·토스트, 칸반 확정 열에 두 문서, 대표 신원 보고함에서 학부모용 문서 표시, 390px 가로 넘침 없음, 콘솔 오류 없음.
- 확인 못 한 것: 대표 보고함의 새 통합본 화면(같은 제목의 예시 문서가 있어 도구가 예시를 열었다. 같은 `LearningReportView`라 문서 화면 확인으로 대신함), 로그인 세션 상태, 키보드 이동.
- 남은 것: 예시 통합본(fixture, 스냅샷 없음)은 대체 화면으로 보인다(담당자 fixture라 그대로 둠). 안 쓰게 된 `learning/components/ReportPreview.tsx`는 지웠다(사용자 결정 가안, 다른 안은 머지 뒤 정리). 지우기 전 사용처가 자기 정의뿐인 것을 확인했고, 지운 뒤 `tsc --noEmit`·대상 테스트 193개 통과. UI 정렬 작업의 STATUS·작업 로그 기록도 아직 쓰지 않았다.
- 미실행: `/check`, `/verify`.
- 화면 확인 중 개발 서버에 `useCreateLearningDocument` 빌드 오류 화면이 떴다. 두 파일을 차례로 고치는 사이에 서버가 빌드한 중간 상태였고, 지금 파일에는 그 이름이 없으며 새로 연 페이지에 오류 화면·콘솔 오류가 없다. 파일을 고치는 순서(쓰는 쪽 먼저)를 지키지 않아 생긴 일이다.
- `/check`(12/16, `fe57765`): format·typecheck·test(67파일 393개)·build 통과, **lint 실패**(`LearningDialogs.tsx` 학부모용 미리보기 `useMemo`, `react-hooks/preserve-manual-memoization` 2건). 원인: 고른 학습자를 `list.unshift(picked)`로 목록 배열에 넣고 바꿔서 React Compiler가 `picked`에서 나온 의존값도 바뀔 수 있다고 봤다. 이번에 `useMemo`를 더하면서 드러났다.
- lint 수정(사용자 결정 가안): 목록을 바꾸지 않고 새 배열(`[picked, ...found]`)로 만든다. 다른 안은 `useMemo` 없애기(나안: 그릴 때마다 생성 시각이 바뀜), 고를 때 상태에 저장(다안). 확인: `tsc --noEmit`, Prettier 출력 비교, learning 테스트 6파일 79개, 개발 서버에서 고른 학습자(검색어 "14"에 안 맞음)가 목록 맨 앞에 남고 미리보기가 그대로인 것. eslint는 `/check`로만 돌려서 아직 확인하지 않았다.
- `/check`(12/16, `ae7a5c9`): format·typecheck·test(67파일 393개)·build 통과, **lint 같은 2건으로 다시 실패**. 위 원인 진단(`unshift`)이 틀렸다. 실제 원인은 `picked`를 목록 배열에 넣는 것 자체다. 그 배열이 아래에서 `.map`으로 쓰여 React Compiler가 `picked`와 거기서 꺼낸 `id`·`consent`가 바뀔 수 있다고 본다. 저장소 파일은 바꾸지 않고 표준 입력 eslint로 세 경우를 비교했다: 지금 파일은 실패(재현), `picked`를 배열에 넣지 않는 변형은 통과(원인 확인용, 수정안 아님), 아래 수정안은 통과.
- 담당자 방식 확인(사용자 질문): 담당자 코드에는 이 규칙을 끄거나 고친 기록이 없다. 같은 상황인 과목 분석 리포트 미리보기(`ReportPreviewDialog`)는 `useMemo` 의존값에 props·상태를 그대로 두고 안에서 계산한다. 담당자의 lint 예외 3곳은 `useEffect`의 `exhaustive-deps`(애니메이션·타이머, 이유 주석 있음)로 다른 경우다.
- lint 재수정(사용자 결정 가안, 담당자 방식): 의존값을 `[open, pickedId, learners]`로 두고 메모 안에서 학습자를 찾아 계산한다. 목록을 새 배열로 만드는 `ae7a5c9` 변경은 동작이 같아 그대로 두고, 이유를 잘못 적은 주석만 고쳤다. 다른 안은 `useMemo` 없애기(나안), 고를 때 상태에 저장(다안). 확인: `tsc --noEmit`, Prettier 출력 비교, learning 테스트 6파일 79개, 개발 서버에서 처음 열 때 안내, 고르면 미리보기, 검색어 "14"에서 고른 학습자 맨 앞(7명), 동의 없음 학습자 경고·표지 표시, 만들기 뒤 문서 화면 이동, 콘솔 오류 없음. eslint는 `/check`로만 확인한다.
- 템플릿 범위 확인(사용자 질문): 기획서 v8은 "템플릿 페이지"(`kind=template`, 고쳐 쓰는 빈 양식 12개)와 "자동 생성 보고서 양식"(`kind=report_form`, `lms_summary`·`lms_parent` 포함)을 나눈다. 이번 작업은 후자다. 사용자 결정 가안: 보고서 양식으로 두고 기획서와 다른 점(요약 칸 추가, 순서, "강의" 표기)은 PR에 밝힌다.
- 대시보드를 토대로 자동 생성(사용자 결정 가안): 스냅샷을 원본 가짜 로그가 아니라 대시보드 응답과 화면 계산(`overviewModel`·`learnerModel`)으로 만든다. 통합본은 핵심 지표 카드·핵심 발견 문장을 그대로 담고, 강의별 표는 완료율(시작·완료 쌍), 학습자별 표는 학습 기록·학습한 콘텐츠·완료·퀴즈 제출·퀴즈 평균. 학부모용은 학습자 요약·상세로 같은 내용을 만든다. 다른 안은 원본 로그 계산에 지표·발견만 더하기(나안), 서버가 정해진 때 자동 생성(다안, 범위 밖).
  - 바뀐 점: 통합본 강의별 "평균 진도" → "완료율"(집계에 진도 값이 없음), 학습자별 "영상 시작" 열 없앰. 기기 필터를 걸면 학습자별 퀴즈 열은 기기를 적용하지 못한다는 안내를 문서에 넣는다. 통합본은 학습자 상세가 와야 만들 수 있다(대화상자에 "불러오고 있어요").
  - 확인: 테스트 먼저(새 스냅샷 테스트 7개가 고치기 전 모두 실패) 뒤 통과. 테스트는 화면 계산과 같은지(핵심 지표·발견), 필터 4가지에서 표 합계가 대시보드 숫자와 같은지(학습 기록 합 = 학습 이벤트, 강의별 시작·완료 합 = 도넛, 학습자별 시작·완료 = 완료 목록)를 본다. 학생 로그 화면(2~4주차·Web, learner110)에서 화면 카드 값과 문서 값을 읽어 비교해 모두 같았다(800건·83명·54.5%·79.5점, 표 합계 143/78·83명·800건). 학부모용도 학습자 보기와 같다(12개 중 10개, 퀴즈 13회 85.9점). 390px 넘침 없음, 콘솔 오류 없음. 화면에서 고친 것: 핵심 지표 칸의 증감(▲ 숫자)이 중간에서 줄바꿈되던 것.
  - 확인 못 한 것: eslint(`/check`로만), 학습자 상세를 늦게 받는 상태의 "불러오고 있어요" 화면(프리뷰는 바로 온다).
- `/check`(12/16, `d4f92be`): format·typecheck·test(67파일 397개)·build 통과, **lint 실패**(경고 1건: `utils/learning.test.ts`의 안 쓰는 `previewLogRows` 불러오기). 원인: 원본 로그로 문서를 만들던 통합본·학부모용 테스트를 대시보드 기준으로 다시 쓰면서 쓰는 곳이 없어졌는데 불러오는 줄을 남겼다. `useMemo` 의존값(대시보드·학부모용 대화상자)은 lint 오류 없음.
  - 수정(사용자 결정, `d0afabe`): 그 불러오기 한 줄만 지웠다. `previewLogRows` 함수는 CSV 저장에 계속 쓰여 그대로 둔다. 동작 변화 없음. 확인: 파일에 이름이 더 없음, 그 테스트 파일 36개 통과, Prettier 검사 같음(`/check` 대신 아님).
  - 재발 방지(사용자 결정 가안): 끝내기 전에 바꾼 파일을 직접 읽어 안 쓰는 불러오기·변수와 `useMemo` 의존값을 확인하고, 보고에 "읽어서 확인함(eslint 아님)"으로 구분한다. 구현 중 eslint를 돌리게 규칙을 바꾸는 안은 팀장 승인·harness PR이 필요해 고르지 않았다.
- `/check`(12/16, `34d71e5`): format·lint·typecheck·test(67파일 397개)·build 모두 통과(종료 코드 0, lint 경고 0건). 파일 수정 없음.
- 다음: UI 정렬 PR 머지 뒤 push·PR, 새 세션 `/verify`, 담당자 리뷰.
- 기록 위치(12/16, 사용자 지시 "빨리 문제 해결해", 가안): #160 머지 전까지 이 절을 UI 정렬 절 앞에 두고 기록 변경을 마지막 커밋 하나에 모았다(STATUS 끝 충돌 방지). 12/17 main 위로 옮긴 뒤 시간 순서로 되돌렸다. 이 절의 `/check` 커밋 번호(`fe57765`·`ae7a5c9`·`d4f92be`·`d0afabe`·`34d71e5`)는 옮기기 전 번호라 백업 브랜치 `backup/learning-report-forms-before-rebase`에만 남아 있다(그 백업은 지우지 않는다). 옮긴 뒤 같은 내용의 커밋은 `629fda0`~`4d01923`이다.
- PR 시점(12/16, 사용자 위임 "문제가 안 생기는 방향으로 정해"): 정해 둔 대로 #160 머지 뒤 올린다. UI 브랜치를 대상으로 지금 올리는 안은 #160이 squash 머지되면 이 브랜치를 main 위로 옮긴 뒤 force push해야 해서(에이전트 금지) 고르지 않았다. 머지 뒤에는 로컬에서 옮기고 처음 push하므로 force push가 필요 없다.

## 2026-12-17 문서 양식을 서버 학습 보고서 계약에 맞추기 (`feat/fullstack/learning-report-forms`)

- 계기: 먼저 머지된 담당자 #162의 [ADR-20261216-learning-report-generation](adr/ADR-20261216-learning-report-generation.md)이 "프론트에서 임의의 분석 수치를 받아 확정 문서를 만드는 방식은 사용하지 않는다"고 정했다. 서버 `POST /v2/reports/learning`은 종류·기간·학습자·재시도 키만 받고 `report_data`(공유 스키마 `learningReportDataSchema`)를 저장한다. 12/16에 웹이 대시보드 화면 계산으로 스냅샷을 만들던 방식과 부딪혔다.
- 사용자 결정 가안(나안: 그대로 올리고 차이를 PR에 적기, 다안: 버튼을 실제 API에 연결까지): 양식이 서버 계약 모양을 그대로 받아 그리고, 웹의 수치 계산은 없앤다. 프리뷰는 같은 모양의 가짜 데이터를 쓴다.
- main 위로 옮기기: 백업 `backup/learning-report-forms-before-rebase4`를 만든 뒤 `c068037` 이후 8커밋을 `origin/main`(`e4f609b`) 위로 옮겼다. 충돌 없음(`useDepartmentDocuments.ts`의 #162 `homeKey`와 STATUS는 자동 병합, 병합 결과를 diff로 확인).
- 바꾼 것:
  - `utils/reports.ts`: 웹 스냅샷 계산(`buildSummaryReport`·`buildParentReport`, 345줄)을 지우고 공유 스키마 읽기(`readLearningSnapshot`)·기간 이름·한국 시간 날짜 표기만 남겼다.
  - 새 `__fixtures__/previewLearningReport.ts`(프리뷰 전용): 가짜 로그를 서버 집계 규칙(한국 시간 자정 기준 `[from, to)`, 영상 시청은 학습자·콘텐츠 쌍, 퀴즈 응시는 재응시 포함, 평균 소수 둘째 자리, 진도는 영상·퀴즈 완료 수 내림, 90% 이상 완강, 강좌 집단은 기간 안 첫 시작)대로 묶고, 서버 `reportData`와 같은 규칙으로 통합본·학부모용 데이터를 만든다. 가짜 데이터에 없는 값은 `// DEFAULT:`(프리뷰 "오늘" 2025-03-02, 학기 = 가짜 로그 전체, 이름 = ID, `course_complete`를 영상 완료로, 퀴즈 제목 "강좌 n번 퀴즈").
  - 양식: 통합본은 요약 칸(학습 로그·활동 학습자·영상 시청·퀴즈 응시) → 학습자별 학습 현황 → 강좌별 진도, 학부모용은 설명 문장 → 요약 칸 → 수강 강좌와 진도 → 퀴즈 점수(점수 없음과 0점 구분). 표 머리글과 설명 문장은 서버 문서 본문과 같다. 보호자 동의 여부는 문서에 넣지 않는다(서버와 같음, 대화상자 경고와 만든 뒤 안내로만 보여 준다).
  - 대화상자: 대시보드 필터 대신 서버 요청과 같은 값만 고른다(집계 기간 최근 7일·30일·학기, 기본 30일, 통합본은 대시보드에서 고른 학습자만 선택적으로). 기존 `Segmented` 토글을 썼다.
  - 제목: 서버 규칙(`… — 생성일`, 한국 시간 날짜).
  - 담당자 파일: `board.ts`의 `learningReport`를 공유 스키마로 바꾸고 `.catch(undefined)`를 붙였다. 프리뷰 저장소는 문서 목록 전체를 한 번에 검사해서, 12/16 모양으로 저장된 문서 하나 때문에 목록 전체가 예시 문서로 되돌아갈 수 있었다. 이제 그 문서는 남고 데이터만 비어 제목·본문으로 보인다. `useDepartmentDocuments.ts`는 타입만 바꿨다.
  - [계약 필요 문서](design/2026-12-10-learning-dashboard-contract-needs.md) §6을 서버 계약 기준으로 다시 썼다(12/16 결정 필요 3가지는 ADR로 정해짐).
- 확인(두 가지 방법):
  - 1차 대상 테스트: learning·department·home·course-logs 18파일 208개 통과, `tsc --noEmit` 통과. 새 테스트는 원본 가짜 로그를 다른 방법으로 다시 세어 합계·기간·학습자 줄 규칙을 본다. 일부러 진도를 반올림으로 바꾸면 실패하는 것을 확인했다(영상 시청을 로그 수로 세는 변형은 가짜 데이터에 같은 쌍의 재생이 한 번뿐이라 구분되지 않음).
  - 2차 서버 코드 대조: 같은 가짜 집계를 서버 `apps/document/src/reports/render.ts`의 `reportData`·`renderReport`에 넣은 결과와 프리뷰 결과·제목을 비교했다. 기간 3가지 통합본 3개 + 학부모용 320개 모두 같음(scratchpad 임시 스크립트, 저장소에 넣지 않음).
  - 화면(개발 서버): 1440px 통합본 기간 바꾸기·만들기 → 문서 화면, 학부모용 동의 없음 학습자 경고·만들기 안내 → 문서 화면 → 칸반, 12/16 모양 문서를 넣어도 목록 12개 유지·대체 화면, 대표 보고함에서 학부모용 양식 표시, 390px 두 대화상자 가로 넘침 없음, 콘솔 오류 없음.
  - 읽어서 확인(eslint 아님): 바꾼 파일 16개에 안 쓰는 불러오기 없음, 두 대화상자 `useMemo` 의존값이 쓰는 값과 같음. 안 쓰는 구조분해 변수는 담당자 방식(`void`)을 따랐다. Prettier는 `/check`로만 확인한다(긴 한국어 안내문은 줄바꿈이 바뀌지 않게 상수로 뺐다).
  - 타입 검사 전에 공유 스키마 빌드 결과물(`packages/schemas/dist`, Git 제외)이 12/16 것이라 #162 스키마가 없어 `pnpm --filter @papers/schemas run build`로 다시 만들었다(코드 검사가 아니라 웹이 읽는 결과물 갱신).
- 확인 못 한 것: eslint·Prettier(`/check`로만), 서버 API 실제 호출(연결은 범위 밖, 서버도 운영 배포 전), 학기 설정이 없을 때 서버의 400 `TERM_NOT_AVAILABLE`(프리뷰는 학기를 가짜 로그 전체로 둠).
- 범위 밖·남은 것: 버튼을 웹 프록시 `/api/document/v2/reports/learning`에 연결(CSRF, 재시도 때 같은 `request_id`, 오류 코드 안내), 서버 문서 화면(`DocumentV2View`)이 `report_data`를 이 양식으로 그릴지, 대시보드 머리말의 통합본 버튼이 대시보드 범위에 로그가 없으면 꺼지는 기존 규칙(이제 문서는 서버 기간 기준이라 맞지 않을 수 있음, main 동작이라 그대로 둠).
- 미실행: `/check`, `/verify`.
- 다음: 사용자 `/check` → 확인 뒤 push·PR(리뷰어 `maru-dev4905`) → 새 세션 `/verify`.
- `/check`(12/17, `7a130b9`): format·lint·typecheck·test(70파일 411개)·build 모두 통과. 파일 수정 없음.

## 2026-12-17 보고서 양식에 차트·핵심 발견 넣기(가안) + report_data v2 설계(나안 초안) (`feat/fullstack/learning-report-forms`)

- 계기: 사용자 "대시보드 보고서에 대시보드는 하나도 안 들어가 있고 엉망이야. 강좌 로그 '분석 리포트 만들기' 양식을 참조하고 보고서 양식을 찾아보고 다시 만들어". 사용자 결정: 가안(서버 계약 그대로, 기존 `report_data`만으로 차트와 규칙 문장)부터 하고, 결과를 보고 나안(계약 확장)을 더한다. 이어서 "나안까지 가자", 나안은 설계안·ADR 초안만, 가안 코드와 같은 PR.
- 참고한 보고서 양식(웹 검색): LMS 보고서는 요약·핵심 발견 → 완료 → 참여 → 평가 → 권장 조치, 학부모 보고서는 강점 → 근거 → 다음 단계·가정 지원, 쉬운 말, 긍정으로 시작(d2l·360learning·teachfloor·acer·sopact·jotform·adobe 글).
- 가안(코드):
  - 새 `utils/reportInsights.ts`: 통합본 핵심 발견(가장 낮은·높은 진도 강좌, 70점 미만 학습자, 학습량 적은 학습자)과 학부모용 잘한 점·보강할 점·다음 단계, 분포 구간. 기준값은 `// DEFAULT:`(70점, 50%, 중앙값 절반). 카드는 강좌 로그 인사이트 카드와 같은 칸(증상·근거·원인 가설·개선 제안)이고, 증상에 비교 기준 차이를 적는다. 카드 문장에는 학습자 이름·ID를 넣지 않는다(과목 분석 설계의 LLM 입력 규칙, 명단은 상세 표에만).
  - 새 `components/ReportCharts.tsx`: 대시보드와 같은 Recharts·색(`C`)·축 글자. 가로 진도 막대, 구간 분포 세로 막대(70점 미만 강조), 점수 추이 선, Figure 틀.
  - 통합본: 요약 → 핵심 발견 → 강좌별 평균 진도·완강률 → 학습량·점수 분포 → 학습자별 상세 → 강좌별 상세. 학부모용: 설명 → 요약 → 잘한 점·보강할 점 → 강좌별 진도 → 점수 추이·점수 표 → 다음 단계·가정에서 도울 일.
  - 화면 확인 중 고친 것: 학습자 118명 막대 → 구간 분포, 진도 소수점 → 정수, 완강자 0명이면 빈 차트 대신 안내, 0% 막대·글자 사라짐, 390px 축 글자 겹침 → 구간 시작값, 평균 글자 겹침 → 제목 옆으로, 390px 진도 막대 짧음.
- 나안(문서만): [report_data v2 설계안](design/2026-12-17-learning-report-data-v2.md), [ADR-20261217-learning-report-data-v2](adr/ADR-20261217-learning-report-data-v2.md)(제안). 기획서와 대조해 난이도 차트 제외(학습 로그 보고서는 로그 사본·이름만), 학부모용 기기 분포 제외(원본 필드 제외), 차트·핵심 발견은 기획서 양식 표 밖이라 기획 확인 필요, 표지 세리프 제목 미적용을 적었다. 계약·공유 스키마·`apps/document`는 고치지 않았다(팀장·maru 승인 대기).
- 확인: `tsc --noEmit` 통과, learning 테스트 7파일 92개 통과(새 규칙 테스트 7개: 경계값 69.99·70점, 4명 기준, 이름·ID 없음, 구간 합계), 개발 서버 1440·390px 통합본·학부모용 문서 화면 가로 넘침 없음·차트 3·2개.
- 확인 못 한 것: eslint·Prettier(`/check`로만, 새 코드에 긴 줄이 있어 format 실패 가능성 높음), 새 테스트에 일부러 결함을 넣어 실패하는지, 만들기 대화상자 안 미리보기 화면(같은 컴포넌트).
- 미실행: `/check`, `/verify`.
- 다음: 사용자 `/check` → 확인 뒤 push·PR(리뷰어 `maru-dev4905`, PR 본문에 나안 승인 요청) → 새 세션 `/verify` → 승인되면 계약 PR.
- `/check`(12/17, `ec79678`·`4609e43`): format만 실패(새로 쓴 5개 파일의 긴 줄, 5분 제한을 이유로 정리하지 않고 커밋함). lint·typecheck·test(71파일 418개)·build 통과. 사용자 결정 가안: 그 5개 파일에만 `prettier --write`(`df8aa82`). 바뀐 것은 공백·끝 쉼표·괄호·타입 멤버 끝 세미콜론뿐임을 비교로 확인, tsc·learning 테스트 92개 통과.
- `/check`(12/17, `df8aa82`): format·lint·typecheck·test(71파일 418개)·build 모두 통과. 파일 수정 없음.
- 교훈: 시간 제한 안에 제대로 못 끝내면 시간을 더 요청하거나 가능한 범위를 먼저 말하고, 정리 안 된 코드는 커밋하지 않는다.

## 2026-12-17 통합본 강좌별 상세 표 → 강좌별 수강자 비중 트리맵 (`feat/fullstack/learning-report-forms`)

- 요청: "보고서에 학생 로그 화면의 대시보드가 들어가면 좋겠다, 강좌별 상세를 강의별 활동 비중 차트로". 대시보드 트리맵은 웹이 로그로 센 강좌별 이벤트 수를 쓰는데 `report_data` v1 강좌 행에는 이벤트 수가 없다(#162 ADR상 웹이 세서 넣을 수도 없음). 사용자 결정 가안: 지금은 있는 값(강좌별 수강자 수)으로 같은 트리맵을 "강좌별 수강자 비중"으로 넣고, 나안 설계안에 `tracks[].events`를 추가해 서버가 주면 "강의별 활동 비중"으로 바꾼다.
- 바꾼 것: 대시보드 `TreemapCard`의 그림 부분을 `ShareTreemap`으로 나눠 문서와 같이 쓴다(대시보드 이름·툴팁·높이 364px 그대로, 화면으로 확인). 통합본 순서: 요약 → 핵심 발견 → 진도·완강률 → 수강자 비중 → 학습자 분포 → 학습자별 상세. 강좌별 상세 표를 지운 대신 트리맵 아래에 강좌마다 비중·수강자·완강자 목록(`trackShareLines`)을 둔다(작은 상자는 글자가 빠지고 문서는 마우스로 볼 수 없어서). 쓰지 않게 된 `ReportParts`의 `ProgressBar`를 지웠다. [설계안](design/2026-12-17-learning-report-data-v2.md)에 `tracks[].events` 추가.
- 화면 확인 중 고친 것: 문서 틀은 카드처럼 높이를 채우지 않아 트리맵 높이가 0이 됨 → `ShareTreemap`에 고정 높이(문서만 300px), 390px에서 목록이 "완강 0 / 명"처럼 갈라짐 → 조각 단위로만 줄바꿈.
- 확인: `tsc --noEmit` 통과, learning 테스트 93개 통과(새 목록 테스트는 정렬을 뒤집으면 실패함을 확인), 개발 서버 1440·390px 문서 차트 4개·가로 넘침 없음, 대시보드 트리맵 같음. 읽어서 확인(eslint 아님): 안 쓰는 불러오기 없음.
- 미실행: `/check`, `/verify`.
- 트리맵 색(12/17, 사용자 결정): 대시보드 색(브랜드색 10~94%)은 문서에서 혼자 튀고, 8~40%는 밋밋하다는 의견에 따라 문서만 14~72%(`ShareTreemap` `soft`, 진한 상자만 흰 글자, `// DEFAULT:`). 대시보드 색은 그대로. 확인: tsc 통과, learning 테스트 93개 통과, 1440·390px 화면.
- 트리맵 색(12/17, 사용자 요청): 비중이 가장 큰 상자만 72% → 78%로 조금 더 진하게. tsc 통과, 1440px 화면 확인.
- 기간 토글(12/17, 사용자 지적 "shadcn 스타일 맞지?"): 문서 대화상자 안(workspace `Surface`)의 기본 button 규칙(data-slot 없는 button에 흰 배경·테두리·최소 38px)이 `Segmented`의 비선택 버튼에 들어가 모든 칸이 흰 카드처럼 보였다. `Segmented`가 배경·테두리·높이를 직접 정하게 고쳤다(workspace 파일은 그대로). 대화상자·대시보드 토글 계산 스타일과 화면으로 확인, tsc·learning 테스트 통과.
- 학부모용 창 크기(12/17, 사용자 요청 "바뀌지 않게 하거나 바뀐 크기를 처음부터"): 학습자를 고르기 전 616px → 고른 뒤 990px(1440px 화면)로 커지던 것을 처음부터 최대 높이(90dvh)로 연다. 남는 높이는 본문 줄에 주고, 고르기 전 안내 상자가 미리보기 자리를 채우며 버튼 줄은 창 아래에 둔다(Footer `mt-auto`, 통합본 간격은 그대로 16px). 들여쓰기가 바뀐 JSX 한국어 문장은 Prettier 줄바꿈이 바뀌지 않게 상수·템플릿 문자열로 뺐다. 확인: 1440px 920×990·390px 358×760으로 고르기 전후 같음, 390px 버튼 줄 스크롤 없이 보임, tsc·learning 테스트 93개 통과. 중간에 편집 위치를 잘못 잡아 파일이 깨져 마지막 커밋 내용으로 되돌린 뒤 다시 고쳤다.
- push(12/17): `feat/fullstack/learning-report-forms`를 origin에 처음 올림(`3e8da0b`, 사용자 지시). PR은 아직 없음.
- `/check`(12/17, `3e8da0b`): format·lint·typecheck·test(71파일 419개)·build 모두 통과. 파일 수정 없음.
- PR(12/17): #176 생성(head `126a871`, 리뷰어 `maru-dev4905`, 사용자 지시).
- `/verify`(12/17, 새 세션, head `126a871`): Low 3건 + 리뷰어 판단 1건. 코드와 화면으로 다시 확인한 뒤 사용자 결정으로 Low 3건을 이 PR에서 고쳤다.
  - L1: 학부모용 '잘한 점' 85점, 학습량 적음 판단의 최소 학습자 4명에 `// DEFAULT:`가 없었다 → 상수 `HIGH_SCORE`·`MIN_LEARNERS_FOR_QUIET`로 빼고 `// DEFAULT:` 주석에 이유와 함께 적었다. 85점 경계 테스트(85 넣음·84.99 안 넣음·점수 없음 안 넣음) 추가.
  - L2: 학부모용 대화상자 안내 상자(`Waiting`)가 바뀌어도 스크린리더가 읽지 않았다 → `role="status"`.
  - L3: 문서 화면은 줄바꿈이 낱자 단위(word-break normal)이고 대화상자 미리보기만 낱말 단위였다 → 두 문서 양식 최상위에 `break-keep`. 지적된 "학습 리포|트" 끊김은 가짜 데이터(learner110 제목이 한 줄)로는 재현하지 못했다.
  - 리뷰어 판단 1건(직원용 문서 본문과 학부모에게 보내는 서버 본문의 관계)은 코드로 정할 일이 아니어서 고치지 않았다(maru·기획 확인).
- 확인: `tsc --noEmit` 통과, learning 테스트 94개 통과, 개발 서버 390px 학부모용 문서 화면 word-break `keep-all`·가로 넘침 0, 대화상자 안내 `role=status`로 읽힘. 읽어서 확인(eslint 아님): 안 쓰는 이름 없음, 바뀐 줄 폭 80 이하(한글 2칸).
- 확인 못 한 것: eslint·Prettier(`/check`로만), 실제 스크린리더 음성, 85점 테스트가 기준을 바꾸면 실패하는지.
- 참고(이번 변경 아님): 편집기 Tailwind 제안 `sm:max-w-[920px]` → `sm:max-w-230`이 대화상자 두 곳에 뜬다(이 PR에서 넣은 값, `/check` lint는 통과).
- 미실행: `/check`.
- 다음: 사용자 확인 뒤 PR #176에 push → 사용자 `/check` → maru 리뷰.
- push(12/17): `eecb433`을 PR #176에 올림(사용자 확인). 리뷰 요청은 대기 중 그대로(제출된 리뷰 없음, `main` 보호 규칙 없음)라 다시 요청하지 않았다. 반영 내용과 리뷰어 판단 1건 의견 요청을 PR 코멘트로 남김(사용자 확인).
- `/check`(12/17, `eecb433`): format·lint·typecheck·test(71파일 420개)·build 모두 통과. 파일 수정 없음.
- 다음: maru 리뷰, 나안 승인(팀장·maru) 뒤 계약 PR.
- 통합본 핵심 발견(12/17, 사용자 요청): 카드에서 원인 가설·개선 제안을 뺐다(`Insight`의 `hypothesis`·`suggestions` 필드와 카드 칸, 안 쓰게 된 아이콘·색 삭제). 섹션 제목 "2. 핵심 발견과 다음 조치" → "2. 핵심 발견"(사용자 결정). 함께 고친 것: 근거 문장의 "명단은 5. 학습자별 상세 표"가 트리맵을 넣은 뒤로 실제 번호(6)와 달랐다 → 번호 없이 "학습자별 상세 표"로. 확인: tsc 통과, learning 테스트 94개 통과, 개발 서버 1440·390px 통합본 문서에서 카드 4개·빠진 문구 없음·가로 넘침 0. 읽어서 확인(eslint 아님): 안 쓰는 불러오기·이름 없음, 바뀐 줄 폭 80 이하. 미실행: `/check`.
- 통합본 핵심 발견 카드 높이(12/17, 사용자 요청 "1, 2, 3, 4가 자리를 너무 많이 차지"): 제목 위 한 줄을 따로 쓰던 번호를 제목 앞 같은 줄로 옮겼다(카드마다 약 20px, 1440px에서 섹션 약 670 → 580px). 같은 날 완강률 칸이 비어 보인 것은 프리뷰 가짜 데이터의 완강자가 모든 기간·강좌에서 0명이라 안내 문장이 뜬 것(사용자 결정 가안: 그대로 둠). 확인: tsc·learning 테스트 94개 통과, 1440·390px 화면. 미실행: `/check`.
- 통합본 핵심 발견 대표 지표(12/17, 사용자 요청 "빨간 줄·초록 줄을 첫 줄로"): 색 글자 지표를 번호·제목과 같은 줄에 두고, 좁은 화면에서는 지표만 다음 줄로 넘긴다(번호와 제목은 한 덩어리라 번호만 남지 않음, 390px에서 처음엔 번호만 남아 고침). 확인: tsc·learning 테스트 94개 통과, 1440·390px 화면. 폭 80 넘는 새 줄 2개는 속성 하나짜리 className(같은 파일의 기존 줄과 같은 모양, `/check` format으로 확인 필요). 미실행: `/check`.
- 학부모용 문서 만들기 창(12/17, 사용자 요청 "강좌 로그 분석 리포트 창에 맞춰"): 왼쪽 학습자 목록(280px) + 좁은 종이 배치를 과목 분석 리포트 미리보기처럼 한 칸으로 바꿨다. 학습자는 위쪽 줄의 드롭다운으로 고른다(사용자 결정, 기획서 v8 "학습자를 고르는 드롭다운이 있는 모달"과도 맞음). 대시보드의 `LearnerCombobox`를 다시 쓰고 선택 속성 두 개를 붙였다(`allowAll`: '전체 학습자' 항목 끄기, `showConsent`: '동의 없음' 뱃지). 기본값은 지금 동작 그대로라 대시보드는 바뀌지 않음(화면으로 확인). '전체' 항목이 없을 때 빈 검색에서 Enter를 눌러도 고른 학습자가 풀리지 않게 막았다. 목록이 없어져 쓰지 않게 된 `cal` 속성을 지웠다(`LearningDashboard` 호출부 포함). 확인: tsc·learning 테스트 94개 통과, 1440px 고르기 전후 창 크기 같음·종이 폭 756px·요약 칸 한 줄 4개, 390px 358×760 전후 같음, 빈 검색 Enter 뒤 선택 유지, 대시보드 드롭다운 '전체 학습자'·뱃지 없음·높이 36px. 390px에서 창 밖으로 넘는 요소 19개는 퀴즈 점수 표(가로 스크롤 상자 안)로, 바꾸기 전과 같음. 읽어서 확인(eslint 아님): 안 쓰는 불러오기 없음, 새 주석 폭 80 이하(문자열 className 줄은 Prettier도 나누지 않음). 미실행: `/check`.
- 학부모용 창 만들기 버튼(12/17, 사용자 요청): "리포트 만들기" → "문서로 만들기", 만든 뒤에는 "만든 문서 열기"로 바꿔 문서로 넘어가기 전 다시 눌러도 같은 문서를 또 만들지 않게 했다(과목 분석 리포트 미리보기와 같은 동작). 통합본 창은 그대로("통합본 만들기", 만든 뒤 버튼 그대로). 확인: tsc·learning 테스트 94개 통과, 화면에서 버튼 글자 확인, 두 클릭 사이 30ms 간격이면 문서 1개만 생김(같은 순간 두 번 보내는 합성 클릭은 2개 생김, 과목 분석 리포트 창과 같은 방식). 칸반 확정 열 등록은 기획서 v8(23·203·233줄)과 맞고 화면으로 확인. 기획서의 "칸반에 등록했어요" 토스트 + 뷰어 링크와 지금의 바로 이동 방식 차이는 미룬 v8 기본값 목록에 이미 있음. 미실행: `/check`.
- 통합본 완강률 안내·학부모용 학습자 드롭다운(12/17, 사용자 요청): 완강자 0명 안내를 두 줄로 나눠 "완강은 영상·퀴즈의 90% 이상이에요."를 다음 줄에 둔다. 학부모용 창의 학습자 드롭다운을 옆 집계 기간 토글과 같은 높이 29px·1px 테두리·모서리 9px·회색 바탕으로 맞췄다(`LearnerCombobox` `compact` 선택 속성, 번호 칸도 작게·숫자 길이만큼 늘어남). 너비는 ID와 '동의 없음'이 들어가게 230px 유지. 대시보드 드롭다운은 230×36 그대로(화면 확인). 확인: tsc·learning 테스트 94개 통과, 1440px 두 칸 높이·테두리·바탕 계산값 같음, 세 자리 번호 칸 넘침 없음, 통합본 문서 안내 두 줄. 미실행: `/check`.
- 학부모용 잘한 점·보강할 점 문장(12/17, 사용자 요청): 짧은 끝맺음으로 바꿨다 — "영상 N개를 시청", "강좌를 끝까지 완료", "퀴즈 평균 N점으로 이해도 우수", "○○ 진도 N% 진행", "퀴즈 N개가 70점 미만". 다음 단계(보호자에게 부탁하는 문장)는 그대로. 테스트: 기존 진도 테스트를 새 문장에 맞추고, 예시 문장("영상 1개를 시청", "업무자동화 진도 37% 진행")을 그대로 확인하는 테스트 추가(예전 문장 코드에서는 두 테스트가 실패함을 확인). 확인: tsc·learning 테스트 95개 통과, 1440px 학부모용 미리보기 화면. 미실행: `/check`.
- 학부모용 보강할 점 0% 강좌(12/17, 사용자 결정): "○○ 진도 0% 진행" → "○○ 아직 시작 전". 테스트에 0% 강좌 예시 추가. 확인: tsc·learning 테스트 95개 통과, 화면(learner079 "클라우드 아직 시작 전"). 미실행: `/check`.
- 학부모용 다음 단계 0% 강좌(12/17, 사용자 결정): "○○ 다음 강의를 이어서 들을 수 있게…" → "○○ 첫 강의를 시작할 수 있게 함께 시간을 정해 주세요." 테스트에 다음 단계 문장 확인 추가. 확인: tsc·learning 테스트 95개 통과, 화면(learner079 클라우드). 미실행: `/check`.
- 학습 로그 화면 제목(12/17, 사용자 요청): "학습 로그 대시보드" → "학습 로그"(기획서 v8 화면 제목 기본값, `// DEFAULT:`). 미룬 "v8 기본값과 다른 5가지" 중 제목 항목 처리. 확인: tsc 통과, 1440px 화면 h1 "학습 로그". 미실행: `/check`.
- 학습 활동량 변화 차트(12/17, 사용자 요청 "일별처럼 선 그래프로 통일"): 주·월별 막대를 일별과 같은 영역 선으로 바꿨다(`ActivityChart` 하나의 AreaChart). 일부 날짜만 있는 구간(*)은 연한 막대 대신 속이 빈 점, 막대 위 숫자는 빼고 마우스를 올리면 값을 보여 준다. 주별 두 줄 축 글자는 그대로. 전체 보기·개인 화면 모두 같은 컴포넌트라 함께 바뀜. 확인: tsc·learning 테스트 95개 통과, 1440px 전체 보기에서 일별 점 60개·주별 9개(속 빈 점 1개, 9주*)·월별 2개 영역 선, 바꾸기 전 화면(주별 막대 9개·월별 2개)과 비교. 알게 된 것(이번 변경 전부터): 세로축 숫자가 1,000 이상이면 앞자리가 잘림. 미실행: `/check`.
- 학습 로그 필터 줄(12/17, 사용자 결정 가안): 드롭다운 7칸을 강좌 로그 분석 탭과 같은 알약 모양으로 — 평소 바탕 없이 회색 글자, 마우스를 올리면 연한 회색, 고른 필터(기본값과 다른 칸, 주차는 1주차·마지막 주차가 아닐 때)는 검정 바탕·흰 글자. 너비는 글자 길이에 맞춤. 공통 `FormSelect`는 그대로 두고 className만 넘김(사용자 지시 "공통은 건드리지 마"), 학습자 칸은 `LearnerCombobox` `pill` 선택 속성. 학부모용 창의 작은 드롭다운은 그대로. 확인: tsc·learning 테스트 95개 통과, 1440·390px 화면, 난이도·학습자 고르면 검정 탭, 학부모용 창 드롭다운 230×29·테두리 1px 그대로. 미실행: `/check`.
- 학습 로그 필터 줄 테두리·간격(12/17, 사용자 요청 "회색 테두리도 없애", "위아래 갭 줄여"): 필터 줄의 회색 테두리·그림자·둥근 모서리를 없애고 좌우 여백을 0으로 해 칸을 본문 왼쪽 끝에 맞췄다. 위아래는 카드 사이 간격(24px)보다 좁게 `-my-3 py-1.5`로 당겨 알약 칸과 위·아래 요소 사이가 약 34px → 18px. 공통 `cardBox`(카드 15곳이 씀)는 그대로 두고 필터 줄에서만 덮어씀. 스크롤 중 위에 붙는 동작과 흰 바탕은 그대로. 확인: tsc·learning 테스트 95개 통과, 1440·390px 화면(맨 위·스크롤 900px), 계산 스타일 테두리 0px·그림자 none·가로 넘침 없음. 미실행: `/check`.
- 데이터 품질 칸 바탕(12/17, 사용자 요청 "회색 아주 아주 옅게"): 숫자 칸 5개 바탕 `bg-muted` → `#fafafb`(학습 화면에서 이미 쓰는 아주 옅은 회색). `CompletionLists.tsx` `DataQualityCard`만. 확인: tsc·learning 테스트 95개 통과, 1440px 화면 계산 색 rgb(250,250,251). 미실행: `/check`.
- format 검사 실패 수정(12/17, `/check` 결과, 사용자 승인): `reportInsights.ts`·`LearningDialogs.tsx`에서 손으로 나눈 두 줄을 prettier 기준대로 한 줄로 합쳤다(`prettier --write` 쓰지 않음). 원인: 한글을 너비 2로 잡은 손 계산이 prettier와 달랐다. 확인: 커밋할 버전 두 파일 prettier 통과, 앱 전체 `prettier --check` 통과, learning 테스트 95개 통과. 커밋하지 않은 학부모용 창 첫 학습자 변경은 이 커밋에서 뺐다.
- 학부모용 창 첫 학습자(12/17, 사용자 요청 "빈 화면 나오게 하지 말고 학습자 중 하나 표시"): 대시보드에서 학습자를 고르지 않고 열면 드롭다운 목록(대시보드 필터에 맞는 학습자) 맨 위 학습자로 열어 바로 미리보기를 보여 준다(`// DEFAULT:`). 고른 학습자가 있으면 그대로 그 학습자. 창을 열 때마다 `key`가 바뀌어 다시 계산된다. 필터에 맞는 학습자가 없으면 예전처럼 빈 상태. 확인: tsc·learning 테스트 95개·prettier 통과, 1440px 화면(고르지 않음 → learner110·미리보기·버튼 활성, 닫았다 다시 열어도 같음 / learner093 고름 → 창도 learner093). 미실행: `/check`.
- main 합치기(12/17, 사용자 결정 "문제가 가장 덜 생기는 쪽"): PR #176이 main과 충돌(PR #181이 `LearningDashboard.tsx`를 권한 확인 → 실제 API 화면/가짜 데이터 화면으로 나눔). rebase는 force push가 필요해 하지 않고 main(`6689adf`)을 merge했다. 충돌 두 곳은 #181의 구조(권한 확인을 앞으로, `PreviewLearningDashboard` 분리)를 따르고 #176처럼 예전 문서 요청(`action`·`LearningDocumentRequest`)은 뺐다. 합친 뒤 이 파일의 main 대비 차이가 #176 원래 변경과 같음을 확인. #181 실제 API 화면이 쓰는 부품(머리말·도넛·아바타·차트 카드)의 props가 #176 쪽과 맞음을 읽어서 확인. 확인: tsc 통과, 웹 테스트 72파일 427개 통과, 1440px 화면(제목 "학습 로그", 통합본·학부모용 창). 미확인: 실제 API 화면(`scope.mode === 'server'`)은 실제 로그인이 필요해 화면으로 보지 않음. 미실행: `/check`.
- 대시보드 숫자 버그 3건(12/17, 브랜치 `fix/fullstack/learning-dashboard-numbers`, main `b504408`에서 시작, 사용자 결정 추천안): ① 퀴즈 점수 분포 — 55점 미만도 첫 칸에 들어가는데 이름이 "55~59점"이었다. 칸 계산은 그대로 두고 첫 칸 이름을 "~59"/"59점 이하"로, 마지막 칸 툴팁 "100~100점"을 "100점"으로(`scoreBin`·`scoreBinText`, `learner.ts`). ② 데이터 신뢰도 — 가입일보다 앞선 로그는 집계 칸에 이미 있는데 분모에 한 번 더 더했다. 분모를 "집계된 로그 + 집계 전에 걸러진 로그"로 바꾸고 칸별 비율도 같은 분모를 쓴다(`overview.ts`). 가짜 데이터 전체 기간 98.639% → 98.633%(화면 표시는 98.6% 그대로). ③ 활동 추이 — 가장 크게 준 주가 마지막 온전한 주이면 "이후 주차도 0명 안팎"이 나왔다. 뒤에 온전한 주가 없으면 그 문장을 빼고, 학습자 0명인 주와는 비교하지 않게 했다(0으로 나누기 방지). 테스트 5개를 먼저 써서 고치기 전 코드에서 모두 실패함을 확인(신뢰도 테스트는 처음에 기본 정밀도로 써서 통과해 버려, 소수 10자리로 고쳐 실패를 확인). 확인: tsc·learning 테스트 87개 통과, 1440px 화면(활동 추이 "68명 → 58명.", learner018 54점이 "~59" 칸). 미확인: 점수 칸 툴팁은 화면에서 띄우지 못해 테스트로만 확인. 범위 밖으로 남김: 걸러진 로그 한 줄이 여러 문제(예: 등록 안 된 학습자 + 점수 범위 오류)에 해당하면 여러 번 센다 — 집계 픽스처 모양을 바꿔야 해서 별도 작업. 미실행: `/check`.
- main 두 번째 합치기(12/17, #188 머지 뒤, 사용자 결정 순서): main(`fc2a878`, PR #188 포함)을 merge했다. 충돌은 세 파일 끝(`learning.test.ts`의 새 테스트 묶음, STATUS, 작업 로그)에서 양쪽이 줄을 덧붙인 것뿐이라 양쪽을 모두 남겼다. 맨 위 import는 자동으로 합쳐짐. 확인: tsc 통과, 웹 테스트 72파일 432개 통과(#176 427개 + #188 5개), `learning.test.ts` prettier 통과, 1440px 화면(활동 추이 "68명 → 58명.", 제목 "학습 로그", 학부모용 창). 미실행: `/check`.
