# 오목이 4B 가드·Planner 배포 준비

상태: 배포 설정 준비. AWS 적용·모델 다운로드·추론·품질 확인 미실행.

## 구성

- Deployment·Service: `omoki/vllm-guard`.
- 모델: `Qwen/Qwen3-4B-Instruct-2507-FP8`.
- 모델·토크나이저 revision: `8591804019c8b22094c3b5b4454e0edc05dffc98`.
- 이미지: vLLM `v0.35.0`, manifest에 공식 이미지 digest 고정.
- Gateway: `omoki-guardrail`·`omoki-planner` → `http://vllm-guard.omoki.svc.cluster.local:8000/v1`.
- 서버 이름: `qwen3-4b-instruct-2507-fp8`.
- 초기 Git 선언은 `replicas: 0`. 승인된 기동 변경 전에는 GPU를 요청하지 않는다.
- 기존 Argo CD `llm-gateway` Application의 directory source가 새 YAML을 함께 관리한다. 기존 리소스처럼 namespace는 manifest에서 `omoki`를 명시한다.
- Gateway ConfigMap은 subPath 마운트다. 변경을 반영하도록 Gateway Pod template의 `papers.io/config-revision`을 올렸다. 이후 라우팅 수정 시에도 값을 올린다.

4B는 가드·Planner 공용 1개다. 오목이 답변 생성은 DeepSeek, 임베딩은 OpenAI라는 사용자 방향을 유지하며 이번 변경은 두 외부 API를 연결하거나 호출하지 않는다. ABSA 8B·AI LAB 약 12B의 배포·모델 선택·게이트웨이 기존 별칭 변경은 범위 밖이다.

오목이 쪽 설정(오목이 PR #96): `OMOKI_GUARD_BASE_URL=http://llm-gateway.ailab.svc.cluster.local:4000/v1`, `OMOKI_GUARD_API_KEY`(게이트웨이 키), `OMOKI_GUARD_MODEL=omoki-guardrail`, `OMOKI_PLANNER_MODEL=omoki-planner`, `OMOKI_PLANNER_MODE=json_schema`, `OMOKI_GUARD_TIMEOUT=8`.

## 기동 전 조건

1. 팀장 확인과 아래 ADR 검토를 거쳐 배포 PR을 반영한다.
2. 이미지의 CUDA 요구와 현재 GPU 노드 드라이버 호환을 확인한다. GPU에서 이미지를 실행한 기록은 아직 없다.
3. 기존 `vllm-shared`·`vllm-ailab`은 0으로 유지한다. 현재 NVIDIA device plugin은 GPU 독점 할당이다. 이 manifest가 ABSA 8B와 GPU 하나를 공유하게 만들지는 않는다.
4. **EKS Stop 선행 보완:** 현재 `.github/workflows/eks-stop.yaml`은 `vllm-shared`·`vllm-ailab`만 0으로 내린다. `vllm-guard`도 NodeClaim 삭제 전에 0으로 내리는 한 줄을 별도 harness PR로 추가해야 한다. 이 변경이 main에 들어가기 전에는 상시 가동하지 않는다. 이 인프라 변경에서는 `.github`를 수정하지 않았다.
5. 가드·Planner가 사용될 때 Gateway의 두 별칭은 준비된 4B를 가리켜야 한다. 0인 동안 호출 실패는 정상 응답으로 간주하지 않는다.

## 기동·종료

승인된 Git 변경으로 `vllm-guard.yaml`의 replicas를 1로 바꾸고 Argo CD가 반영하도록 한다. 이때 GPU Spot 노드·디스크·다운로드 트래픽 비용이 생길 수 있다. `kubectl scale`만 실행하면 Argo CD selfHeal이 Git 값(0)으로 되돌릴 수 있다.

기동 후 확인할 명령(이 문서 작성 중 실행하지 않음):

```bash
export AWS_PROFILE=papers
kubectl -n omoki get deploy,pods,svc -l app.kubernetes.io/name=vllm-guard
kubectl -n omoki rollout status deployment/vllm-guard --timeout=30m
kubectl get nodes -l papers.io/workload=gpu
```

모델 다운로드·로딩은 Deployment가 자동으로 한다. 별도 다운로드 Job·PVC는 없다. 다운로드 캐시는 Pod의 disk emptyDir에 두므로 Pod 재생성 시 다시 받을 수 있다. `/dev/shm`의 메모리 볼륨은 이 캐시와 별개다. 첫 로딩에는 startupProbe로 최대 약 30분을 허용한다.

종료할 때는 승인된 Git 변경으로 replicas를 0으로 돌린다. 다른 GPU workload가 없고 기존 Karpenter 정책이 정상 동작하면 빈 노드가 정리된다. 롤백은 두 Gateway 별칭을 이전 backend로 되돌리고 config-revision도 올린다. 기존 backend가 0이면 롤백 후에도 추론은 불가능하다.

## 요청된 검사에서 확인할 사항

- `/check` 요청 후 YAML·Argo CD 리소스 적용 형태와 고정 이미지의 실행 옵션을 확인한다.
- 배포 승인 후 startup·readiness·L4 메모리·Host RAM·실제 모델 ID를 확인한다. image pull·FP8 로딩·드라이버 호환은 정적 설정만으로 통과 판정하지 않는다.
- 인증된 Gateway 경로로 가드·Planner 별칭을 각각 호출한다. 마스터 키·토큰을 명령 기록·로그·답변에 출력하지 않는다.
- Planner는 오목이의 실제 JSON Schema를 사용한다. 모델이 기동됐다고 분류 정확도나 JSON 준수가 검증된 것은 아니다.
- 가상 질문·공격 사례·정상 질문 오차단·타임아웃을 기존 기준선과 비교한다. 운영 인증·키 분리 및 실제 문서 전송 범위는 오목이 연동 작업에서 다룬다.

## 참고

- 모델: https://huggingface.co/Qwen/Qwen3-4B-Instruct-2507-FP8
- 런타임: https://github.com/vllm-project/vllm/releases/tag/v0.35.0
- 결정 초안: `tracks/infra/docs/adr/ADR-20261214-omoki-guard-4b.md`
