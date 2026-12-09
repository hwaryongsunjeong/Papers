#!/usr/bin/env bash
set -euo pipefail

api="https://${KUBERNETES_SERVICE_HOST}:${KUBERNETES_SERVICE_PORT_HTTPS:-443}"
token_file=/var/run/secrets/kubernetes.io/serviceaccount/token
ca_file=/var/run/secrets/kubernetes.io/serviceaccount/ca.crt
base=/apis/velero.io/v1/namespaces/velero
deadline=$((SECONDS + 1500))

kube() {
  curl --silent --show-error --fail --max-time 15 --cacert "$ca_file" \
    -H "Authorization: Bearer $(cat "$token_file")" "$@"
}

# 1) Velero BackupStorageLocation이 Available 상태가 될 때까지 대기한다.
while :; do
  bsl=$(kube "$api$base/backupstoragelocations/default")
  [[ "$(jq -r '.status.phase // ""' <<<"$bsl")" == Available ]] && break
  (( SECONDS < deadline )) || { echo 'Backup storage location is unavailable' >&2; exit 1; }
  sleep 5
done
bucket=$(jq -er '.spec.objectStorage.bucket | select(type == "string" and length > 0)' <<<"$bsl")
region=$(jq -er '.spec.config.region | select(type == "string" and length > 0)' <<<"$bsl")
prefix=$(jq -r '.spec.objectStorage.prefix // ""' <<<"$bsl")
[[ -z "$prefix" ]] || { echo 'Unexpected Velero storage prefix' >&2; exit 1; }
export AWS_DEFAULT_REGION="$region" AWS_PAGER=""

# 2) 클러스터 밖 SSM 파라미터로 최초 설치(fresh)와 복구 재기동(restore)을 명시적으로 분기한다.
mode=$(aws ssm get-parameter --name "/papers/recovery/mode" --query Parameter.Value --output text)
expected=$(aws ssm get-parameter --name "/papers/recovery/target-backup" --query Parameter.Value --output text)
echo "Recovery gate config: mode=${mode}, target_backup=${expected}"

if [[ "$mode" == "fresh" ]]; then
  aws s3api list-objects-v2 --bucket "$bucket" --prefix backups/ --output json > /tmp/objects.json
  count=$(jq '.Contents | length // 0' /tmp/objects.json)
  if [[ "$count" != "0" ]]; then
    echo "Refusing fresh start: existing backup objects found in s3://${bucket}/backups/" >&2
    exit 1
  fi
  echo 'Fresh install confirmed with empty backup storage; start with new PVCs'
  exit 0
elif [[ "$mode" != "restore" ]]; then
  echo "Invalid recovery mode in SSM /papers/recovery/mode: ${mode}" >&2
  exit 1
fi

# 3) restore 모드: 지정된 백업의 S3 메타데이터 존재·완료·미만료 여부를 엄격히 검증한다.
[[ -n "$expected" && "$expected" != "none" ]] || {
  echo 'Restore mode requires a valid /papers/recovery/target-backup' >&2
  exit 1
}

aws s3api get-object --bucket "$bucket" --key "backups/${expected}/velero-backup.json" /tmp/metadata.json >/dev/null
jq -e --arg name "$expected" '
  .metadata.name == $name and .status.phase == "Completed"
' /tmp/metadata.json >/dev/null || {
  echo "Specified backup ${expected} is not Completed or metadata mismatch" >&2
  exit 1
}

expiration=$(jq -r '.status.expiration // ""' /tmp/metadata.json)
if [[ -n "$expiration" ]]; then
  exp_epoch=$(date -u -d "$expiration" +%s)
  now_epoch=$(date -u +%s)
  if (( exp_epoch <= now_epoch )); then
    echo "Specified backup ${expected} is expired (${expiration})" >&2
    exit 1
  fi
fi

# 4) Velero API에 지정 백업 메타데이터가 Completed 상태로 동기화될 때까지 대기한다.
while :; do
  if backup=$(kube "$api$base/backups/${expected}" 2>/dev/null); then
    if [[ "$(jq -r '.status.phase // ""' <<<"$backup")" == "Completed" ]]; then
      break
    fi
  fi
  (( SECONDS < deadline )) || { echo "Velero did not sync completed backup ${expected}" >&2; exit 1; }
  sleep 5
done

# 5) 같은 클러스터에서 재시도할 때 이미 존재하는 Restore를 재사용하고 지정 백업 일치를 확인한다.
restore_url="$api$base/restores/papers-restore"
status=$(curl --silent --show-error --max-time 15 --cacert "$ca_file" \
  -H "Authorization: Bearer $(cat "$token_file")" -o /tmp/restore.json -w '%{http_code}' "$restore_url")
if [[ "$status" == 404 ]]; then
  restore_body=$(jq -n --arg backup "$expected" \
    '{apiVersion:"velero.io/v1",kind:"Restore",metadata:{name:"papers-restore",namespace:"velero"},spec:{backupName:$backup,restorePVs:true}}')
  kube -X POST -H 'Content-Type: application/json' \
    --data "$restore_body" "$api$base/restores" >/dev/null
elif [[ "$status" != 200 ]]; then
  echo "Restore lookup failed: HTTP $status" >&2
  exit 1
fi

while :; do
  restore=$(kube "$restore_url")
  phase=$(jq -r '.status.phase // ""' <<<"$restore")
  selected=$(jq -r '.spec.backupName // ""' <<<"$restore")
  [[ -z "$selected" || "$selected" == "$expected" ]] || { echo 'Restore selected an unexpected backup' >&2; exit 1; }
  case "$phase" in
    Completed)
      [[ "$selected" == "$expected" ]] || { echo 'Restore backup was not confirmed' >&2; exit 1; }
      echo "Restore completed from ${expected}"
      exit 0
      ;;
    Failed|PartiallyFailed|FailedValidation)
      echo "Restore failed: ${phase}" >&2
      exit 1
      ;;
  esac
  (( SECONDS < deadline )) || { echo 'Restore timed out' >&2; exit 1; }
  sleep 5
done
