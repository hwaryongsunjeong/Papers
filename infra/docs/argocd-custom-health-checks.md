# Argo CD 커스텀 헬스체크

[Argo CD values.yaml](../argocd/applications/argocd/values.yaml)의 `configs.cm`에 정의된 `resource.customizations.health.*` 항목이 무엇인지, 왜 필요한지, 각각 어떤 기준으로 상태를 판정하는지 설명한다.

## 1. 커스텀 헬스체크란?

Argo CD는 관리 대상 Kubernetes 리소스마다 **Health 상태**(`Healthy`, `Progressing`, `Degraded`, `Suspended`, `Missing`)를 계산한다.

- `Deployment`, `StatefulSet`, `Service` 같은 내장(built-in) 리소스는 Argo CD가 기본 헬스체크 로직을 제공한다.
- 반면 Velero의 `Restore`, `Schedule`이나 App-of-Apps 패턴의 자식 `Application` 같은 **CRD(Custom Resource Definition)** 는 Argo CD가 기본 판정 기준을 모르거나, 우리 운영 의도와 다르게 판정할 수 있다.
- 이때 `argocd-cm` ConfigMap의 `resource.customizations.health.<apiGroup>_<Kind>` 항목에 **Lua 스크립트**를 등록해, Argo CD가 해당 리소스의 `spec`/`status`를 직접 읽고 Health 상태를 판정하게 만드는 기능이 **커스텀 헬스체크**다.

## 2. Papers에서 왜 필요한가?

Papers는 **App-of-Apps 패턴**(`root` Application이 하위 Application들을 생성·동기화)과 **`argocd.argoproj.io/sync-wave` 순서 제어**를 사용한다.

```text
sync-wave -25 : storage              (gp3 StorageClass)
sync-wave -20 : velero-config        (VolumeSnapshotClass, Schedule/pvc-data, restore-check RBAC)
sync-wave -10 : developer-access     (개발자 읽기 전용 RBAC)
                velero-restore-check (기존 백업 존재 시 복구 수행 Job)
sync-wave   0 : 업무 워크로드         (PVC가 복구된 뒤에 기동)
```

Argo CD의 `sync-wave`는 **이전 wave의 모든 리소스가 `Healthy`가 될 때까지 다음 wave를 시작하지 않는다.**
커스텀 헬스체크가 없거나 어긋나면 두 가지 문제가 생긴다.

1. **순서 보장 실패**: `Application`이나 `Restore`의 완료를 기다리지 않고 바로 다음 wave로 넘어가, PVC 복구가 끝나기 전에 워크로드가 빈 PVC로 기동될 수 있다.
2. **무한 대기(교착)**: 의도적으로 일시 정지(`paused: true`)한 `Schedule`을 Argo CD가 `Progressing`으로 계속 붙잡고 있으면, `root`가 wave `-20`에서 영원히 멈춰 뒤따르는 `developer-access`, `velero-restore-check`가 아예 동기화되지 않는다.

## 3. Papers에 등록된 3가지 커스텀 헬스체크

모두 [infra/argocd/applications/argocd/values.yaml](../argocd/applications/argocd/values.yaml)에 정의되어 있으며, `platform` Terraform 적용 시 `argocd` 네임스페이스의 `argocd-cm` ConfigMap으로 반영된다.

### 3-1. `argoproj.io_Application`

- **대상**: `root` Application이 관리하는 하위 Argo CD `Application` 리소스
- **필요 이유**: Argo CD v1.8+부터 기본 동작은 자식 `Application`의 Health를 부모로 전파하지 않는다. 이 커스텀 헬스체크를 넣어야 `root`가 sync-wave `-20`(`velero-config`)의 실제 완료를 확인한 뒤 wave `-10`으로 넘어간다.
- **동작**:
  - `obj.status.health`가 아직 없으면 `Progressing` (`"Waiting for child Application"`)
  - `obj.status.health`가 채워지면 자식 `Application`의 `status`와 `message`를 그대로 반환

### 3-2. `velero.io_Restore`

- **대상**: Velero `Restore` CR (`velero.io/v1`)
- **필요 이유**: 클러스터 재기동 시 PVC 복구가 끝난 뒤에만 후속 리소스가 진행되어야 하며, 복구 실패 시 대기하지 않고 즉시 `Degraded`로 드러나야 한다.
- **동작** (`obj.status.phase` 기준):
  - `Completed` → `Healthy`
  - `Failed` / `PartiallyFailed` / `FailedValidation` → `Degraded`
  - 그 외(`New`, `InProgress`, 미생성 등) → `Progressing`

### 3-3. `velero.io_Schedule`

- **대상**: Velero `Schedule` CR (`velero.io/v1`, 예: `velero/pvc-data`)
- **필요 이유**: Papers의 `Schedule/pvc-data`는 정기 자동 백업을 끄고(`spec.paused: true`), 클러스터 종료 절차나 수동 트리거가 이 템플릿을 참조해 백업을 실행하도록 설계되어 있다. Velero 컨트롤러는 `paused: true`인 Schedule의 `status.phase`를 `Enabled`로 채우지 않으므로, Argo CD 기본 헬스체크는 이를 계속 `Progressing`으로 판정해 `velero-config`(wave `-20`)에서 전체 sync-wave가 멈춘다.
- **동작**:
  - `obj.spec.paused == true` → `Healthy` (`"Schedule is paused"`)
  - `obj.status.phase == "Enabled"` → `Healthy`
  - `obj.status.phase == "FailedValidation"` → `Degraded`
  - 그 외 → `Progressing`

## 4. 변경 반영 방법

`values.yaml`은 Argo CD 자체가 아니라 `infra/terraform/platform/helm.tf`의 `helm_release.argocd`가 읽어 주입한다. 따라서 커스텀 헬스체크를 수정한 뒤 `main`에 머지하면, GitHub Actions `Terraform` 워크플로에서 `platform`의 `plan → apply`를 실행해야 클러스터의 `argocd-cm`에 반영된다.
