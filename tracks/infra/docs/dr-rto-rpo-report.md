# Papers 클러스터 레벨 DR 지표(RTO / RPO) 실측 및 기동 시간 최적화 리포트 (DEV-04)

## 1. 장애 시나리오 범위 (Scope) 및 용어 정의

본 리포트의 RTO/RPO는 **"EKS 클러스터 완전 손실(Cluster-Level Failure)"** 시나리오를 기준으로 실측합니다.

- **가정(Scope)**: EKS 컨트롤 플레인, 워커 노드, NLB, EBS 볼륨 전체가 삭제/손실되었으나, EKS 외부 관리형 스토리지(**RDS MySQL, S3**)는 생존한 상태.
- **실전 검증 방식**: 매일 `EKS Stop`으로 `platform`/`cluster`를 완전 삭제(`terraform destroy`)하고, 다음 날 `EKS Start`로 **IaC(Terraform) + GitOps(Argo CD) + Velero PVC 스냅샷**을 통해 0에서 클러스터 전체를 재구축합니다.
- **계획 중단 vs 비계획 장애 구분**:
  - **RTO (Recovery Time Objective)**: 클러스터가 0인 상태에서 실제 서비스 트래픽(HTTPS 4개 도메인)이 정상 응답하기까지 걸리는 **실제 재구축 시간**이므로, 계획/비계획 모두 동일한 **클러스터 레벨 DR RTO**입니다.
  - **RPO (Recovery Point Objective)**: 계획 중단(`EKS Stop`)은 종료 직전 스냅샷을 찍어 `RPO = 0`이지만, **비계획 불시 장애** 시에는 직전 백업 시점 기준으로 손실 가능성이 발생하므로 아래 표에서 둘을 명확히 구분합니다.

---

## 2. 스토리지별 RPO (Recovery Point Objective)

| 데이터 계층 | 저장 대상 | 백업/보존 방식 | 계획 중단 RPO (`EKS Stop`) | 비계획 장애 RPO (추정) |
|---|---|---|---|---|
| **RDS MySQL 8.4** | 서비스 핵심 데이터 (`identity`, `document`, `lms`, `ailab`) | EKS와 독립 상시 운영 + AWS 자동 백업(PITR) | **0** | **~5분** (RDS 장애 시 PITR) |
| **Amazon S3** | 업로드 문서, 내보내기 PDF/CSV, Tempo 트레이스, vLLM 모델 캐시 | 영구 관리형 스토리지 + 버전 관리 | **0** | **0** |
| **EBS PVC (Velero)** | Prometheus(10Gi), Grafana(5Gi), Qdrant(벡터 DB) | `EKS Stop` 직전 Velero EBS 스냅샷 + S3 메타데이터 | **0** | **최대 24시간** *(일 1회 백업 기준; 정기 스케줄 추가 시 1~6시간으로 단축 가능)* |

---

## 3. 개선 전 (Before) 실측 RTO 기준선

단일 시도(`attempt=1`)로 완전 성공한 최근 2회 `EKS Start` 실행 이력(GitHub Actions API 초 단위 로그) 기준입니다.

| 단계 (Job) | 2026-12-18 (`#50178737111`) | 2026-12-19 (`#50414748561`) | 평균 (Before) | 비중 |
|---|---:|---:|---:|---:|
| 1. 기동 모드 및 복구 지점 사전 검증 | `0m 07s` | `0m 10s` | `0m 09s` | 0.4% |
| 2. Cluster Plan | `0m 30s` | `0m 28s` | `0m 29s` | 1.2% |
| 3. Cluster Apply (EKS + Node + Addons) | `13m 59s` | `14m 07s` | **`14m 03s`** | 35.5% |
| 4. Platform Plan | `0m 50s` | `0m 43s` | `0m 47s` | 2.0% |
| 5. Platform Apply (Argo CD, LBC, Velero) | `2m 05s` | `1m 55s` | `2m 00s` | 5.1% |
| 6. Velero PVC 복구 및 Argo CD 기동 검증 | `11m 08s` | `11m 47s` | **`11m 28s`** | 29.0% |
| 7. CloudFront VPC Origin 연결 | `10m 32s` | `10m 37s` | **`10m 35s`** | 26.8% |
| 8. Discord 결과 알림 | `0m 04s` | `0m 03s` | `0m 04s` | 0.2% |
| **총 소요 시간 (RTO)** | **`39m 15s`** | **`39m 50s`** | **`39m 33s`** | **100%** |

---

## 4. 병목 분석 및 RTO 단축 개선 설계

### 발견된 핵심 병목
- `3. Cluster Apply`(~14m)는 AWS EKS 컨트롤 플레인 및 노드 그룹 프로비저닝 자체 시간이라 단축 여지가 제한적입니다.
- 반면 **`6. Velero/Argo CD`(~11m 28s)**와 **`7. CloudFront VPC Origin 연결`(~10m 35s)**이 **완전 직렬로 실행(합계 22m 03s)**되고 있었습니다.
- 실제로 CloudFront VPC Origin이 필요로 하는 내부 NLB(`k8s-istiosys-papersga*`)는 `6단계` 시작 후 약 2~3분 시점(`sync-wave: -12`)에 이미 `active` 상태가 되며, 이후 `create-vpc-origin → Deployed` 대기(~10분)는 앱 기동과 무관하게 백그라운드에서 선행할 수 있습니다.

### 적용한 개선안 (`.github/workflows/eks-start.yaml`)
1. **Job 분리 및 병렬화**:
   - **`6b. CloudFront VPC Origin 사전 프로비저닝` (`prepare-vpc-origin`)**: `5. Platform Apply` 완료 직후 `6. restore-and-start`와 **병렬 실행**. 내부 NLB가 `active`가 되자마자 VPC Origin을 생성하고 `Deployed`까지 대기(이 시점에는 CloudFront 배포를 건드리지 않으므로 점검 페이지 유지).
   - **`7. CloudFront 트래픽 전환` (`connect-edge`)**: `6`과 `6b`가 **모두 성공**한 뒤 `update-distribution`만 수행(~5초 소요) → 미완성 앱에 트래픽이 조기 노출될 위험 0%.
2. **Discord 총 소요 시간 자동 집계**: `1단계` 시작 epoch를 전달해 `8단계` 완료 알림에 `⏱️ 총 소요 시간`을 자동 표기.
3. **예상 단축 효과**: `6 + 7` 구간 `22m 03s` → `~12m 30s` (**약 9~10분, 전체 RTO ~24% 단축 예상**).

---

## 5. 개선 후 (After) 실측 결과 (`2026-12-21 08:30 KST` 자동 기동, `#50695056959`)

| 단계 (Job) | 개선 전 평균 (Before) | 개선 후 실측 (After) | 증감 |
|---|---:|---:|---:|
| 1~5. 사전 검증 + Cluster + Platform | `17m 28s` | `17m 28s` *(Wall)* | `0m 00s` |
| 6. Velero PVC 복구 및 Argo CD / 6b. VPC Origin (병렬 구간) | `22m 03s` *(6+7 직렬)* | **`15m 12s`** *(6: `10m 51s`, 6b: `15m 12s` 병렬)* | **`-6m 51s` (-31.1%)** |
| 7. CloudFront 트래픽 전환 | *(6+7에 포함)* | **`0m 09s`** | — |
| 8. Discord 결과 알림 | `0m 04s` | `0m 04s` | `0m 00s` |
| **총 소요 시간 (RTO)** | **`39m 33s`** *(Job 합계)* | **`33m 15s`** *(전체 Wall-clock)* | **`-6m 18s` (-15.9%)** |

### 실측 분석 인사이트
- **병렬화 효과 검증**: `6(10m 51s)`과 `6b(15m 12s)`가 동시에 실행되어, 기존 `22m 03s` 걸리던 `6 + 7` 구간이 **`15m 28s`로 `6분 35초(-29.9%)` 단축**되었습니다.
- **크리티컬 패스 이동 확인**: `6. Velero/Argo CD`는 `10m 51s` 만에 먼저 완료되었고, 최종 병목이 `6b`(NLB `active` 대기 ~4m 40s + AWS CloudFront VPC Origin `Deployed` 대기 ~10m 30s)로 이동했습니다. 이후 `7. CloudFront 트래픽 전환`은 단 **`9초`** 만에 완료되었습니다.

### 복구 후 데이터 무결성 체크리스트
- [x] 4개 HTTPS 도메인 정상 응답 (`paperbird.cloud` 200, `lms.paperbird.cloud` 307, `argocd.paperbird.cloud` 200, `grafana.paperbird.cloud` 302)
- [x] Grafana 기존 대시보드(`NodeGraph-Istio` v3 등) 및 데이터소스 유지 확인
- [x] Prometheus 과거 시계열 보존 확인 (15~20시간 전 30개 타깃 시계열 정상 조회)
- [x] Velero PVC 복구(`Completed`) 및 전 서비스 Argo CD `Synced`/`Healthy` 확인
