# LMS 수강평 분석 전용 Gateway와 네트워크

2026-12-18 로컬 변경안. 운영 반영 전 인프라·보안 담당과 팀장이 검토한다. [LMS 워커와 DB 008](../../../fullstack/docs/adr/ADR-20261218-lms-absa.md)이 선행 조건이다.

## 배치 결정

기존 Gateway는 공용 마스터 키를 사용한다. LMS에 이 키를 배포하지 않기 위해 CPU에서 독립 LiteLLM 프로세스를 사용한다. `lms-absa` 하나만 등록하고 기존 `omoki/vllm-shared`의 Qwen3-14B-FP8으로 연결한다. 전용 키는 이 프록시의 마스터 권한이므로 일반 사용자에게 배포하지 않는다. 공용 Gateway 설정·GPU 복제 수·노드 수는 그대로 둔다. 전용 서비스 자격을 공용 Gateway에서 지원하면 통합을 재검토한다.

운영 워커와 전용 Gateway는 각각 replicas 0이다. 워커는 LMS_ABSA_ENABLED도 false다. 두 프로세스를 한 개씩 실행할 때 CPU 요청 합계는 150m, 메모리는 512Mi다. 평가 Job만 실행할 때 워커를 중단한다. 실서비스 워커는 Document와 같은 DB named lock을 사용한다. DB가 없는 평가 Job은 이 잠금을 사용하지 않으므로 다른 공유 GPU 작업이 적을 때 한 번만 실행한다.

## 네트워크와 비밀정보

- [네트워크 정책](../../../../infra/argocd/applications/lms-api/resources/absa-network.yaml)은 평가와 워커의 DNS·전용 프록시 통신을 허용한다. 워커만 Terraform DB 서브넷 3개의 TCP 3306에 접근한다. 프록시는 DNS와 omoki의 vllm-shared TCP 8000만 허용한다. 서비스는 ClusterIP다. 배포 시 CoreDNS 라벨, RDS IP 대역과 실제 차단 여부를 재확인한다.
- [VPC CNI 옵션](../../../../infra/terraform/cluster/addons.tf)은 **클러스터 전체**에 적용된다. 별도 plan에서 애드온 변경, 기존 정책 영향, 노드 에이전트 자원·포트를 검토한다. 적용 전에는 NetworkPolicy가 강제된다고 간주하지 않는다. [AWS 네트워크 정책 구성](https://docs.aws.amazon.com/eks/latest/userguide/cni-network-policy-configure.html)을 참고한다.
- 기존 ESO 권한 범위 안의 `papers/lms/absa`에 독립적인 무작위 sk- 접두 키를 token 속성으로 준비한다. [ExternalSecret](../../../../infra/operations/lms-absa/external-secret.yaml)은 값이 준비된 후 lms-api/resources로 옮긴다. 현재 자동 동기화 대상에서 제외했다. 키를 교체하면 Gateway와 워커를 함께 재시작한다. 토큰이나 원문을 로그에 기록하지 않는다.
- LiteLLM은 기존 Gateway와 같은 main-stable 이미지다. 실제 배포 전에 이미지 digest, 인증 거부, 단일 모델 라우팅, JSON Schema와 thinking 비활성 전달, 요청 본문 로그 차단을 확인한다. 프록시 설정 파일은 subPath라 변경 시 config-revision도 올린다.

## 순서와 롤백

1. LMS 008, #241과 후속 평가 코드, CI 이미지 발행 순으로 진행한다. GitOps 변경을 합칠 때 deployment.yaml의 네 LMS 이미지가 최신 평가 스크립트를 포함하는 동일 SHA인지 확인한다. #241 이미지(dbf46de)에는 워커만 있고 새 238건 평가 묶음과 전용 Gateway 주소 지원은 #242 이미지부터 들어간다.
2. CNI 적용·정책 검증과 ESO 동기화 후 기존 GPU 1번이 가용한 시점에 Gateway만 1개로 설정한다. 무인증·다른 네임스페이스 접근 거부 및 모의 수강평 한 건을 먼저 확인한다.
3. PyYAML이 있는 환경에서 `python3 infra/operations/lms-absa/render-evaluation.py`로 Job JSON을 출력한다. 이 명령은 클러스터에 접속하지 않는다. 승인된 운영 시점에 출력 파일을 kubectl create로 한 번 실행한다. Job에는 DB 자격을 주지 않는다. 238건을 직렬 호출하며 실패 시 전체 자동 재시작은 없다. 24시간 뒤 Job이 정리되기 전에 결과를 보관한다.
4. 분류 오류·응답 유효성·지연과 기존 서비스의 GPU 영향을 검토한다. 운영 승인을 받은 뒤 워커 replicas 1과 실행 플래그 true를 함께 반영한다. 기존 pending 건도 처리되므로 대상 건수를 확인한다.
5. 문제가 있으면 실행 중인 평가 Job을 중지하거나 워커를 0으로 내리고 플래그를 끈 뒤 전용 Gateway를 0으로 복구한다. 공용 GPU와 기존 Gateway는 유지한다. 클러스터 CNI 롤백은 별도 영향 검토 후 진행한다.
