# 오목이 가드·Planner용 4B 전용 Deployment

날짜: 2026-12-14
상태: 사용자 요청에 따른 배포 준비안, 팀장 승인·실환경 적용 전

## 배경

사용자가 가드·Planner용 4B Deployment 준비를 요청했다. 최종 배치 방향은 GPU 하나의 4B+ABSA 8B와 다른 GPU의 AI LAB 약 12B이나, 이번 작업은 오목이 4B만 준비한다. 기존 선언의 vllm-shared는 Qwen3-8B이며 가드·Planner 별칭이 이 backend를 가리킨다.

## 제안

- `omoki` namespace에 `vllm-guard` Deployment·ClusterIP Service 추가.
- Qwen 공식 `Qwen3-4B-Instruct-2507-FP8` 모델·tokenizer revision과 vLLM v0.35.0 이미지 digest를 고정.
- 기존 Gateway의 오목이 두 별칭만 새 backend로 변경. ConfigMap subPath 변경 반영을 위한 Gateway rollout annotation 추가.
- 초기 replicas는 0, 단독 기동을 위한 GPU 1개 요청. GPU 메모리 비율 0.40·컨텍스트 4096·동시 sequence 8은 초기 제안값이며 성능 보장이 아니다.
- 별도 모델 다운로드 Job·영속 PVC·GPU time-slicing은 추가하지 않는다. Pod가 자동 다운로드하며 Pod 재생성 시 캐시는 사라질 수 있다.
- 오목이 답변은 DeepSeek API, 임베딩은 OpenAI API라는 사용자 방향을 유지한다. 외부 API·오목이 앱 코드는 이 PR에서 변경하지 않는다.

## 영향·제약

- 0인 동안에는 새 GPU 비용이 발생하지 않으며 모델 다운로드·추론도 하지 않는다.
- 1로 변경하면 Karpenter GPU Spot 기동·모델 로딩이 필요하다. Host RAM·드라이버·FP8 호환·품질은 확인 전이다.
- 현재 GPU는 독점 할당이므로 8B와 같은 GPU 동시 배치는 아직 지원하지 않는다. GPU 공유는 별도 설계·승인 대상이다.
- EKS Stop에 vllm-guard scale-down을 추가하는 별도 harness 변경이 기동 선행 조건이다. 기존 종료 경로를 보완하지 않고 가동하면 GPU 노드가 재생성될 수 있다.
- 향후 8B ABSA·12B AI LAB 역할을 기존 인프라 문서와 맞추는 작업은 별도다.

## 확인 기록

- 2026-12-14 공개 모델 API에서 모델 revision, Docker Hub에서 v0.35.0 이미지 digest를 조회했다.
- 2026-12-14 검토: vLLM v0.35.0 `vllm/engine/arg_utils.py`에서 사용 인자를 대조했다. `--disable-log-requests`는 정의가 없어(요청 로그 기본 꺼짐, `--enable-log-requests`만 있음) 삭제했다. 이미지 digest(`sha256:626d4b15…`, amd64 약 10GB)와 모델 revision이 공개 저장소에 있음을 다시 조회했다.
- 검사·빌드·컨테이너 실행·AWS 적용·GPU 추론은 수행하지 않았다.

## 되돌리기

Git에서 replicas를 0으로 유지/변경하고 Gateway 별칭을 이전 backend로 되돌린다. ConfigMap 변경과 함께 Gateway config-revision도 갱신한다. DB·기존 문서·Qdrant 데이터는 변경하지 않는다.
