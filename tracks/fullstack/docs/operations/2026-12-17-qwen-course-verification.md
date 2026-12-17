# 강좌 Qwen 보고서 연결 검증

## 구현

- Gateway `document-report` → 기존 shared Qwen3-14B-FP8를 사용한다. JSON schema 출력, thinking 비활성, 30초 제한, 최대 64KiB 응답, 허용 근거/숫자/HTML 검사와 template 대체를 적용했다.
- 표본 없는 지표는 모델 입력에서 제외한다. 실제 초기 응답에서 숫자 반복과 이벤트 수집 지표의 의미 혼동을 발견해 출력 문자열 패턴·근거 ID enum과 지표 정의 프롬프트를 보강했다. 모델 문장은 확정 사실이 아닌 검토할 가설이다.
- 여러 API replica가 공유하는 DB named lock으로 모델 호출을 하나로 제한한다. 잠금 중에는 409 `REPORT_GENERATOR_BUSY`; 작업 큐는 아직 도입하지 않았다.
- 모델/프롬프트 버전/연결 여부를 초안 캐시 키에 포함했다. 프론트는 해당 생성 요청만 45초까지 기다리고 동일 요청의 StrictMode 재마운트에서 중복 취소/재생성을 피한다.
- 기존 버튼·모달·보고서 블록의 색상/간격/레이아웃으로 실제 스냅샷을 표시한다. 근거가 없는 감성·신뢰도는 만들지 않는다. 문서 확정 후 같은 컴포넌트로 다시 열고 목록/홈 캐시만 갱신한다.

## 검증 결과

운영 API/웹/GPU 배포를 교체하지 않고, 수정 모듈을 마운트한 임시 Document Pod와 로컬 웹에서 실제 운영 Identity 로그인·RDS·Gateway·Qwen을 연결했다.

- Document 82 tests, 변경 프론트 API/보고서/문서 18 tests 통과. 추가 검사 보강 후 generator 9 tests 재통과.
- Document build/lint, 웹 typecheck 및 변경 웹 ESLint 통과.
- 실제 서비스팀 계정으로 `integer-m1` 보고서 초안 생성: `text_source=model`, `generator_model=document-report`, 수강 시작 1명. 퀴즈 표본 없음은 기본 안내로 대체.
- 브라우저 미리보기 → 문서 확정 → 저장 문서 조회 200/confirmed/model. 같은 초안 재확정은 동일 문서 ID 반환(200).
- DB 모델 슬롯을 별도 연결에서 점유했을 때 다른 생성 요청이 약 595ms에 409로 응답, GPU 호출 대기열을 늘리지 않음.
- 저장 시 초안을 다시 생성하던 캐시 갱신 문제를 수정했다. 재검증에서 PUT 1회 + POST 1회만 발생하고 문서 화면으로 이동했다.
- 데스크톱과 390px 모바일에서 확인. 모바일 dialog 폭 358px, body/dialog 가로 넘침 없음. 생성 중 상태, template 대체 안내, model 안내를 확인했다.
- 검증 문서 두 건은 ID/종류/강좌/작성자를 확인하고 소프트 삭제 + 변경 Outbox 기록. 시험 template 초안은 만료/내용 제거. 실제 사용자 계정·세션은 변경하지 않았다.
- 임시 Pod/ConfigMap/Secret 및 검증 연결은 종료 후 제거한다. 토큰은 메모리/런타임 Secret으로만 전달했으며 파일·로그·Git에 남기지 않았다.

화면 증거(로컬 임시 파일): `/tmp/papers-qwen-check/qwen-preview-desktop.png`, `preview-mobile.png`, `qwen-saved-desktop.png`.

## 배포 시 필요한 것

이 커밋은 운영 이미지 교체를 포함하지 않는다. Document 이미지에 코드 반영 후 `DOCUMENT_REPORT_GENERATOR_URL`, `DOCUMENT_REPORT_GENERATOR_TOKEN`, 선택적으로 `DOCUMENT_REPORT_GENERATOR_MODEL=document-report`를 설정하고 웹 이미지를 반영한다. 서비스용 Gateway 자격은 인프라/AI 담당과 연결하고 master key를 애플리케이션 설정 파일에 넣지 않는다.

공유 GPU 격리·우선순위는 보장하지 않는다. 오목이 guardrail의 실제 동시 부하 p95 평가는 수행하지 않았다. 운영 활성화 전에 해당 성능 기준과 ingress timeout을 확인해야 한다. 장시간 대기·재시도·우선순위가 필요하면 별도 작업 큐/상태 API로 확장한다.

## 운영 배포 및 실제 생성 검증 (2026-12-17 후속)

- 사용자 승인으로 #196(`89a76e7`)·#197(`67bc95c`) 머지. Document/웹 CI 성공, `papers/document`와 `papers/papers-web`의 `89a76e77208fff77f3bbfd3bc20e8955bd54136d` 이미지 Ready 1/1 확인. ExternalSecret 동기화와 보고서 PUT HTTPRoute timeout 반영 확인.
- 초기 운영 호출은 공유 Qwen replicas=0으로 upstream 503 → template 대체였다. 이 결과는 모델 성공으로 처리하지 않고 검증 초안을 만료 처리했다.
- 이후 사용자의 직접 기동 승인으로 `omoki/vllm-shared`만 replicas=1 설정. Argo CD의 기존 replica ignore/RespectIgnoreDifferences 설정으로 Git 변경 없이 운영 스케일 조정. Karpenter가 g6.2xlarge Spot GPU 노드 1대를 생성했고 모델 캐시/이미지 다운로드·가중치 로드 뒤 Ready 1/1이 됐다. AI LAB 후보 모델 4종 replicas=0 유지.
- Document Pod → LLM Gateway `document-report` 호출 HTTP 200 확인. Gateway는 공유 Qwen3-14B-FP8로 라우팅한다. 비밀값은 출력·파일·Git에 남기지 않았다.
- 실제 paperbird.cloud 서비스팀 로그인 세션에서 `PUT /api/document/v2/course-report-drafts` 201, `text_source=model`, `generator_model=document-report` 확인. 첫 검증 초안: `802ead3d-b103-4176-a4ab-7d700057051f`.
- 실제 화면의 ‘분석 리포트 만들기’ → 미리보기 → ‘문서로 만들기’까지 확인. 저장 문서 `c74b937b-e209-43da-ba6a-58a63bfefacf`, UI 초안 `726ff1d8-3851-46dd-aaa3-01ada10908fd`. 문서 GET 200, status=confirmed, text_source=model. 새로고침 뒤에도 실제 보고서와 AI 가설 안내가 유지된다. 동일 초안 확정 재요청은 200/동일 문서 ID로 중복 방지.
- 검증 시 집계에는 수강 시작 1명·완강 0명·후기 1건/별점 5점·퀴즈 응시 0회가 있었다. 퀴즈 표본 부족을 가짜 점수로 채우지 않고 `—`로 표시. AI 가설/제안과 DB 집계 근거를 구별한다.
- RDS 저장 스냅샷과 생성 Outbox 발행(`published_at=2026-12-17 09:23:26.363 UTC`) 확인. 검증 문서만 UUID·원본 초안·작성자·종류·모델 출처를 검증한 후 soft delete + 삭제 Outbox 처리, 별도 초안만 만료 처리했다. 다른 문서/계정/학습 원본은 변경하지 않았다.
- 데스크톱 저장 화면과 390px 재조회 화면 확인: 가로 넘침 없음. 캡처는 `/tmp/papers-qwen-production/report-preview.png`, `report-saved.png`, `report-saved-mobile.png`.
- 완료 시 공유 GPU 1대/모델 1개는 **기동 유지** 상태다. 신규 GPU 기동이나 AI LAB 실제 평가를 추가하지 않았다.

## 검증 후 GPU 종료

- 사용자 지시: 검증용 GPU는 작업이 끝나면 종료한다. 향후 검증에도 적용한다.
- 공유 Qwen replicas=0, Pod 종료 후 Karpenter WhenEmpty/2m 정책으로 GPU 노드 축소를 진행했다. 별도 GPU 또는 AI LAB 후보 모델을 기동하지 않았다.
- 최종 확인: EC2 `i-0eb1db5109b4dc612`는 `terminated`. 종료 지연 중 Force/SkipOsShutdown 재요청은 papers-user4의 TerminateInstances 권한 부족으로 거절됐으며, Karpenter가 시작한 기존 자동 종료가 완료됐다.
