# 선택적 회사 등록·대표/관리자/사원 관리 구현 검사

## 최종 독립 재리뷰 (8fd5214)

- Claude `ctx_b83a91d309fc`가 `bbc5082..8fd5214`를 읽기 전용으로 재검사했다. **PASS, Critical/High/Medium/Low 모두 0건**. 이전 Low2 해소를 확인했다.
- 직접 실행: web format/lint/typecheck/test69, 지연3그룹, recovery·포커스 검사 사본. 추가 mock으로 409 재조회 0/600/2500ms·503·대상 행 소멸, 사원 역할/이동/상태, 초대 취소, reduced-motion, 배경 폴링17초 포커스 유지, 공간 조회503 재시도·도착 전 저장 전송0회를 확인했다. pageerror0.
- 독립 리뷰 미실행: build, 실제 가입/회사 API/rate-limit/Gmail, Safari/Firefox·화면낭독기·운영 환경. build는 앞선 구현자 로그와 구분한다. 합성 세션 GET과 mock/abort만 사용해 이번 검사에서 DB 쓰기는 없었다.
- 상세 원본: `/tmp/pb-company-management-delays-review/report.md`. 이 결과를 반영한 후속 커밋은 문서만 변경한다.

## bbc5082 독립 PASS 이후 Low2

독립 재리뷰 `ctx_0933e210dc39`는 PASS, 이전 지적9건 해소를 직접 확인했다. 새 Low는 409 후600ms 재조회 중 닫힌 팝업의 반환 대상이 disabled인 것과, 첫 스페이스 조회 전에 빈 선택지를 snapshot으로 고정한 것이었다.

- 포커스: 409 재조회 완료→busy 해제/팝업 닫기. 원래 대상이 비활성이거나 사라졌으면 활성 헤더 동작으로 복귀한다. 일반 백그라운드 갱신에 포커스를 다시 지정하는 effect는 추가하지 않았다.
- 최초 목록: 이동 버튼과 열기 핸들러가 pending/error를 검사한다. 스페이스 대기 안내, 오류 재조회와 저장 잠금도 함께 제공한다. 이미 편집 중인 선택지를 뒤늦은 응답으로 덮어쓰지 않는다.
- `NODE_PATH=/tmp/pb94-browser/node_modules node apps/papers_web/scripts/check-company-management-delays.mjs`: 수정 전 production에서는409 포커스와 미로딩 이동 단언 실패,200 포커스는 통과. 수정 후3개 모두 통과. 서버 조회는 실제 합성 계정 fixture를 사용하고 변경 요청만 가로채며, DB 쓰기는 없다.
- 웹 format/lint/typecheck/test69/build 종료0. 기존 `check-company-management-recovery.mjs`의503 선택 보존·submit 차단·버전 복구 및 `/tmp/pb-company-focus-layout.cjs` 포커스·320px·고의 넘침 검출 통과.
- 로그 `/tmp/pb-company-delays-before.log`, `/tmp/pb-company-delays-after.log`, `/tmp/pb-company-low-{build,recovery,layout}.log`. 백엔드·rate-limit·가입 전수·Gmail은 이번 작은 웹 수정에서 재실행하지 않았다. 최종 커밋의 독립 재리뷰는 별도 요청한다.

## 63a0fb0 독립 FAIL 후 보완

독립 리뷰 `ctx_6f0d50bfc6a8`의 High3/Medium3/Low3을 확인하고 수정했다. 아래는 후속 구현자의 로컬 검사이며 독립 재리뷰 PASS가 아니다.

| 지적 | 수정·증거 |
|---|---|
| H1 생성 시 관리자 업무 배정 우회 | 회사 잠금 안에서 일반 활성 사원만 memberIds 허용. 실제 ON/OFF 관리자×자기/다른 관리자/대표 거부, 공간 수 불변 |
| H2 팀 생성 제품 경로 없음 | 역할/업무 팝업의 새 팀 입력을 기존 teams와 원자적으로 저장. API에서 팀0 확인 후 생성, 별도 실제 신규 회사의 UI에서 첫 팀 생성·팀장 지정 |
| H3 사원 접근 회수 없음 | 버전·감사 기록이 있는 직원 상태 변경, UI 비활성/활성. 실제 회사·본인 문서 접근 거부 및 복구 |
| M1 조회 실패 시 배정 삭제 | 정상 목록/열 때 선택지 유지, 실패 시 save와 submit 차단.15초 폴링503 뒤 선택 수·값 보존과 전송0회, 재조회 후 정상 payload 검사 |
| M2 ON 관리자 관리 UI 소실 | 관리/업무 helper 분리. 설정/양식/일정/스페이스/기존 workspace 경로 적용, 실제 ON 관리자 설정·추가하기 메뉴 확인 |
| M3 무제한 초대 | 대표·회사100명/15분, 수신자5회/15분·60초 대기, 발행 트랜잭션 예약·롤백, 같은 requestId 비차감. 회사명 URL·제어 문자 거부 |
| L1 다른 계정 로그인 중 신규 수락 | 명시적 로그아웃 후 같은 초대에서 비밀번호 가입, 실제 UI 자동 로그인까지 확인 |
| L2 비대표 관리자 추가 링크 | 정책2 대표만 링크 표시, 일반 관리자 설정에서 링크0개 확인 |
| L3 충돌 후 같은 버전 재전송 | 409 팝업 닫기/목록 갱신/다시 선택. 후속 요청의 최신 버전 확인 |

후속 검사:

- web/Identity format·lint·typecheck·build 종료0, 단위69+21=90 통과. Document/server 코드 미변경, 이번 후속 단위 전수 재실행 아님.
- 실제 회사 관리 API 검사 통과. 기존14 API시나리오와 rate-limit SQL3+HTTP1 통과. 재발송 대기60초는 우회하지 않고 실제로 기다린 뒤 성공·동일 키 재시도·이전 링크 폐기를 확인했다.
- 실제 UI6기능그룹+pageerror0 통과. 회복 검사 `check-company-management-recovery.mjs` 통과; `PB_PROBE_DEFECT=1`은 선택지0개 단언에서 의도대로 실패했다.
- 캡처 `/tmp/pb-company-administration-ui/employee-board.png`, `/tmp/pb-company-management-recovery/failed-read-selection.png` 직접 열람: 버튼/행·팝업 내부 간격, 오류 상태에서도 선택 유지와 저장 비활성 확인.320px와 포커스 검사는 기존 별도 스크립트 사용.
- 최종 추가한 관리/업무 분리의 소비처도 확인했다. `/tmp/pb-company-legacy-catalog.cjs`에서 ON 관리자가 `/workspace`의 실제 배정 공간 양식을 선택하면 문서 시작 버튼이 활성이다. 최초 임시 probe가 상위 section의 다른 문서 카드를 클릭해 timeout된 것은 가장 가까운 양식 section 선택으로 정정했다.
- 로그 `/tmp/pb-company-fixes-{api,ui,regression,rate,build,web-test,web-type,web-lint,identity-format}.log`, `/tmp/pb-company-recovery{,-negative}.log`.

검사 중 오류도 구분했다. 홈의 접힌 스페이스 메뉴를 열기 전에 추가 링크 수를 검사한 가정을 고쳐 실제 클릭 후 확인했다. 공유 fixture를 변경하는 실제 UI와 복구 검사를 병렬 실행해 버전 간섭이 있었고, 이후 순서대로 실행해 통과했다. 작성 중인 스크립트의 unused 경고와 제어 문자 정규식 lint는 각각 완성/문자 코드 판정으로 해소했다. 프로세스 종료 직후 포트가 닫히기 전에 재시작한1회는 거부되어 포트 해제 확인 후 다시 시작했다.

기존 미검증 범위(Gmail 수신/운영 프록시·부하/Safari·Firefox/외부 서비스)는 유지한다. 합성 계정과 회사는 로컬 DB에 남는다.

## 최초 구현 기록 (63a0fb0)

- 날짜: 2026-12-03 / #27
- 기준: 승인 설계 커밋 `88da13c` 이후 구현. 기존 회사는 정책1 유지, 신규 회사는 정책2.
- 구현자 로컬 검사이며 독립 리뷰 결과와 구분한다. 독립 Claude 리뷰는 커밋 후 요청한다.

## 구현

- 개인 가입이 실제 계정·동의 이력·세션을 만들고 회사 단계로 이동한다. 회사 단계는 건너뛸 수 있고 홈의 회사 만들기로 다시 접근한다. 회사명·규모만 필수다. 약관은 기본 미선택이며 가입 완료 후 입력/동의 임시 저장을 정리한다.
- 대표 관리보드는 스페이스 없이 노출한다. 다중 이메일 뱃지, 개별 초대 발송 상태, 재발송/취소, 관리자 비활성화, 업무 권한·팀·공간 팝업을 실제 API에 연결했다. 회사가 여러 개일 때 메뉴에 회사명을 표시한다.
- 신규 초대 수락은 고정 회사/이메일 + 비밀번호/확인/필수 동의, 성공 후 자동 로그인. 기존 계정은 로그인 수락하며 비밀번호 불변이다.
- 사원 보드는 검색/역할/공간 필터와 역할 변경·공간 이동을 제공한다. 일반 사원만 변경 가능하고 관리자의 자기 권한 상승은 서버에서 거부한다.
- 관리자 관리/업무 플래그를 분리했다. ON도 배정과 문서 ACL을 따르며 OFF는 작성자여도 본문 접근을 거부한다. 기존 회사의 role 변경 시 새 권한 필드도 동시에 갱신한다.
- Identity 발송 큐는 암호화 토큰·lease·재시도를 DB에 기록한다. 재발송/취소와 권한 변경은 행위자·전후 상태를 감사 기록한다. 이동 재시도는 MySQL JSON 키 순서와 무관하게 구조 비교한다.

## 실행 결과

| 검사 | 결과 |
|---|---|
| web / Identity / Document / server format, lint, typecheck | 모두 종료0 |
| 네 단위 test | web68 + Identity17 + Document14 + server6 = 105 통과 |
| 네 단위 build | 모두 종료0; 웹은 최종 UI 수정 후 재빌드 |
| `node apps/identity/scripts/check-company-administration.mjs` | 7그룹 통과: 개인 가입/회사 생성권·재시도, 다중 초대/단일 사용/대표 ACL, ON 배정/OFF 문서 차단, 역할/이동/자가상승 거부, 기존 비밀번호 불변, 충돌/팀/비활성 복구, 재발송/취소 |
| `node apps/document/scripts/check-api-flow.mjs` | 기존14시나리오 통과. 정책1 팀원→관리자→팀원 변경 후 권한 플래그/실제 관리 요청 거부 단언 추가 |
| `NODE_PATH=/tmp/pb94-browser/node_modules node apps/papers_web/scripts/check-company-administration-ui.mjs` | 실제 API 연결5기능그룹 + pageerror0 통과. 뱃지/권한 토글/사원 역할·이동/초대 가입 자동로그인/개인 가입·건너뛰기·후속 회사 생성 |
| `/tmp/pb-company-focus-layout.cjs` | 초대/권한 팝업 취소 후 원래 버튼 포커스,320px 바깥 넘침 없음. 일부러1600px 폭을 주입하면 넘침 검사가 실패함을 확인 |
| 시각 검사 | 1920·390·320px 보드, 초대 팝업, 초대 수락, 회사 등록 캡처 직접 열람. 폴더/기존 전체 페이지 픽셀 일치는 이번 변경 검사가 아님 |

검사 중 실패도 보존했다. 실제 이동 재전송의 JSON 비교 실패를 고쳤다. 브라우저 검사에는 별표가 붙은 label의 exact 매칭과 기본 동의를 클릭해 해제하는 검사 가정 오류가 있었으며, 안정적인 입력 식별·명시적 check로 바꿨다. 동의 기본값도 실제 가입에 맞춰 미선택으로 수정했다. 초대 팝업 포커스 검사는 수정 전 BODY 이동으로 실패했고 결과 렌더 후 복구를 추가해 통과했다. 재빌드 중 기존 production 프로세스와 자산이 달라진 검사 실패는 서버 재시작 후 재검사했다.

캡처: `/tmp/pb-company-administration-ui/`. 로그: `/tmp/pb-owner-api-current.log`, `/tmp/pb-owner-browser-current.log`, `/tmp/pb-owner-test-current.log`, `/tmp/pb-owner-{format,lint,type}-current.log`, `/tmp/pb-owner-legacy-api2.log`. 테스트 계정/회사는 로컬 DB에 남는다. 세션 fixture는 `/tmp/pb-owner-ui-fixture.json`(합성 계정만,0600)이며 저장소에 넣지 않는다.

## 한계와 실행 상태

- 웹3960 / Identity4010 / Document4020 / 개발 메일함4030 실행. migration007을 소유 로컬 DB에 적용했다.
- Gmail 실제 자격 증명·받은 편지함 도착은 미검증. 로컬 메일함 발송만 확인했다. 메일 일부 실패/재시도는 서비스 단위 테스트이며 실제 공급자 장애·여러 프로세스 동시 실행·lease 회수 부하 검사는 하지 않았다.
- 테마 변경 버튼은 기존 서비스에서 준비 중이다. 임의 `.dark` 주입은 실제 테마 경로가 아니므로 다크 모드 통과로 보고하지 않는다. 새 화면은 기존 `--pb-*` 색상 토큰을 사용한다.
- Safari/Firefox·화면낭독기·부하·운영 프록시 IP 식별·실제 RAG/ABSA/S3·전체 API 계약 동기화는 이번 완료 범위가 아니다. 기존 영구 문서 초안/일반 문서 POST 멱등성·알림 선호 전달도 별도 미완료다.
- 인프라·보안·환경·공통 계약 파일은 이번 diff에서 수정하지 않았다. origin/develop 대비 브랜치에는 이전 작업의 contracts JSON 변경이 이미 존재하므로 이번 리뷰 기준을 `88da13c..구현SHA`로 명확히 한다. 사용자 소유 미추적 `apps/papers_web/AGENTS.md`는 제외한다.
