# LMS 수강평 분석 전용 Gateway와 네트워크

2026-12-18 설계, 2026-12-21 운영 검증에 따라 통신 경로 수정. [LMS 워커와 DB 008](../../../fullstack/docs/adr/ADR-20261218-lms-absa.md)이 선행 조건이다.

## 배치 결정

기존 Gateway는 공용 마스터 키를 사용한다. LMS에 이 키를 배포하지 않기 위해 CPU에서 독립 LiteLLM 프로세스를 사용한다. `lms-absa` 하나만 등록하고 기존 `omoki/vllm-shared`의 Qwen3-14B-FP8으로 연결한다. 전용 키는 이 프록시의 마스터 권한이므로 일반 사용자에게 배포하지 않는다. 공용 Gateway 설정·GPU 복제 수·노드 수는 그대로 둔다. 전용 서비스 자격을 공용 Gateway에서 지원하면 통합을 재검토한다.

2026-12-21 배포는 두 단계로 나눈다. 먼저 전용 Gateway를 1개로 기동하고 워커는 0개, LMS_ABSA_ENABLED는 false로 유지한다. 두 번째 단계는 [#259](https://github.com/hwaryongsunjeong/Papers/pull/259) 이미지 발행과 전용 Gateway 검증 이후 워커를 1개로 올리고 플래그를 true로 변경하는 것이다. [합성 평가 및 운영 검증 결과](../../../fullstack/docs/operations/2026-12-21-absa-document-runtime.md)를 함께 확인한다. 두 프로세스를 한 개씩 실행할 때 CPU 요청 합계는 150m, 메모리는 512Mi다. 평가 Job만 실행할 때 워커를 중단한다. 실서비스 워커는 Document와 같은 DB named lock을 사용한다. DB가 없는 평가 Job은 이 잠금을 사용하지 않으므로 다른 공유 GPU 작업이 적을 때 한 번만 실행한다.

## 네트워크와 비밀정보

- [네트워크 정책](../../../../infra/argocd/applications/lms-api/resources/absa-network.yaml)은 DNS와 Istio ambient의 HBONE(TCP 15008)을 허용한다. 평가와 워커는 LMS waypoint, Gateway는 omoki waypoint로 연결한다. 워커만 DB 서브넷 세 곳에 TCP 3306으로 접근한다. HBONE 포트만으로는 목적지 서비스나 경로를 구별할 수 없으므로 [Istio 정책](../../../../infra/argocd/applications/lms-api/resources/absa-identity.yaml)을 함께 유지한다.
- LMS waypoint의 Service 대상 정책으로 전용 계정 `lms-absa-client`만 Gateway의 모델 조회, 채팅과 상태 조회를 허용한다. 이 계정에 AWS 권한을 부여하지 않으며 Kubernetes API 토큰을 마운트하지 않는다. Gateway의 모델 설정은 하나이고 호출에는 전용 토큰이 필요하다. 네임스페이스의 waypoint 지정과 STRICT mTLS가 선행 조건이다.
- [VPC CNI 옵션](../../../../infra/terraform/cluster/addons.tf)은 **클러스터 전체**에 적용된다. 별도 plan에서 애드온 변경, 기존 정책 영향, 노드 에이전트 자원·포트를 검토한다. 적용 전에는 NetworkPolicy가 강제된다고 간주하지 않는다. [AWS 네트워크 정책 구성](https://docs.aws.amazon.com/eks/latest/userguide/cni-network-policy-configure.html)을 참고한다.
- 2026-12-20 기존 ESO 권한 범위의 `papers/lms/absa`에 독립적인 무작위 키를 `token` 속성으로 생성했다. 12월 21일 [ExternalSecret](../../../../infra/argocd/applications/lms-api/resources/absa-secret.yaml) 동기화 상태가 SecretSynced, Ready=True였다. 키 교체 시 Gateway와 워커를 함께 재시작한다. 토큰과 원문은 기록하지 않는다.
- 2026-12-21 운영 공용 Gateway에서 확인한 LiteLLM 이미지 digest로 고정했다. kubelet HTTP 프로브는 Pod 외부에서 시간 초과됐지만 같은 Pod의 루프백은 200이었다. 준비 상태는 컨테이너 안에서 루프백 HTTP로 확인한다. 프록시 설정은 subPath라 변경 시 config-revision도 올린다.

## 순서와 롤백

1. LMS 008, #241과 후속 평가 코드, CI 이미지 발행 순으로 진행한다. GitOps 변경을 합칠 때 deployment.yaml의 네 LMS 이미지가 최신 평가 스크립트를 포함하는 동일 SHA인지 확인한다. #241 이미지(dbf46de)에는 워커만 있고 새 238건 평가 묶음과 전용 Gateway 주소 지원은 #242 이미지부터 들어간다.
2. CNI 적용·정책 검증과 ESO 동기화 후 기존 GPU 1번이 가용한 시점에 Gateway만 1개로 설정한다. 무인증·다른 네임스페이스 접근 거부 및 모의 수강평 한 건을 먼저 확인한다.
3. PyYAML이 있는 환경에서 `python3 infra/operations/lms-absa/render-evaluation.py`로 Job JSON을 출력한다. 이 명령은 클러스터에 접속하지 않는다. 승인된 운영 시점에 출력 파일을 kubectl create로 한 번 실행한다. Job에는 DB 자격을 주지 않는다. 238건을 직렬 호출하며 실패 시 전체 자동 재시작은 없다. 24시간 뒤 Job이 정리되기 전에 결과를 보관한다.
4. 분류 오류·응답 유효성·지연과 기존 서비스의 GPU 영향을 검토한다. 운영 승인을 받은 뒤 워커 replicas 1과 실행 플래그 true를 함께 반영한다. 기존 pending 건도 처리되므로 대상 건수를 확인한다.
5. 문제가 있으면 실행 중인 평가 Job을 중지하거나 워커를 0으로 내리고 플래그를 끈 뒤 전용 Gateway를 0으로 복구한다. 공용 GPU와 기존 Gateway는 유지한다. 클러스터 CNI 롤백은 별도 영향 검토 후 진행한다.

## 워커 관측과 경보

워커 프로세스가 9464의 GET /metrics에서 직전 60초 단위 집계와 큐 상태를 노출한다. 수집 요청은 SQL이나 모델을 실행하지 않으며 원문, 식별자, 토큰을 포함하지 않는다. 첫 집계 전에는 빈 응답, 시도가 없으면 평균 소요 시간 생략, 최종 처리 건이 없으면 성공률 생략이다.

[PodMonitor와 경보](../../../../infra/argocd/applications/lms-api/resources/absa-monitoring.yaml)는 observability의 Prometheus Pod에서 오는 HBONE만 허용한다. 워커의 Istio 정책은 Prometheus 서비스 계정만 원래 목적지 포트 9464에 접근할 수 있게 제한한다. 워커 희망 복제본이 양수일 때만 경보를 전달한다.

- 기본 경보 기준은 최근 집계 3분 이상 누락 또는 수집 불가가 5분 지속, 15분 이상 대기 지연이 2분 지속, 게이트웨이 장애 구간 5분, 최종 실패 건 5분 지속이다.
- 저장소 루트에서 PyYAML과 promtool로 `python3 infra/operations/lms-absa/check-monitoring.py`를 실행한다. 선택자, 포트, 경보 구문, 중지·정상·수집 누락·장애 조건을 확인한다.
- 2026-12-21 임시 배포에서 ztunnel 로그로 차단 위치를 확인했다. 네트워크 정책 적용 뒤 Prometheus의 수집 상태가 DOWN에서 UP으로 바뀌었다. 다른 네임스페이스에서 지표에 직접 접근하면 시간 초과, Gateway 모델 목록은 403, 전용 계정의 토큰 없는 호출은 401이었다. 실제 외부 경보는 발송하지 않았다.
