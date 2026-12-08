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

# BSL은 사용 가능해질 때까지 기다리되 API 접근 오류는 성공으로 취급하지 않는다.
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

# S3 목록 조회 실패와 빈 백업 저장소를 구분한다. AWS CLI는 기본적으로 모든 페이지를 읽는다.
aws s3api list-objects-v2 --bucket "$bucket" --prefix backups/ --output json > /tmp/objects.json
jq -r '.Contents[]?.Key' /tmp/objects.json > /tmp/keys
if [[ ! -s /tmp/keys ]]; then
  echo 'No backup exists; start with new PVCs'
  exit 0
fi
awk '/^backups\/[^/]+\/velero-backup\.json$/ { print }' /tmp/keys > /tmp/metadata-keys
[[ -s /tmp/metadata-keys ]] || { echo 'Backup objects exist but metadata is missing' >&2; exit 1; }
awk -F/ 'NF >= 3 && $1 == "backups" { print $2 }' /tmp/keys | sort -u > /tmp/backup-directories
awk -F/ '{ print $2 }' /tmp/metadata-keys | sort -u > /tmp/metadata-directories
[[ "$(cat /tmp/backup-directories)" == "$(cat /tmp/metadata-directories)" ]] || { echo 'A backup directory is missing metadata' >&2; exit 1; }
: > /tmp/backups.jsonl
while IFS= read -r key; do
  aws s3api get-object --bucket "$bucket" --key "$key" /tmp/metadata.json >/dev/null
  jq -e '(.metadata.name | type == "string") and (.status.phase | type == "string")' /tmp/metadata.json >/dev/null
  directory=${key#backups/}
  directory=${directory%%/*}
  [[ "$(jq -r '.metadata.name' /tmp/metadata.json)" == "$directory" ]] || { echo 'Backup metadata name does not match its directory' >&2; exit 1; }
  jq -c 'select(.metadata.labels["velero.io/schedule-name"] == "pvc-data" and .status.phase == "Completed") | {name: .metadata.name, started: .status.startTimestamp}' /tmp/metadata.json >> /tmp/backups.jsonl
done < /tmp/metadata-keys
[[ -s /tmp/backups.jsonl ]] || { echo 'Backup objects exist but no completed pvc-data backup was found' >&2; exit 1; }
expected=$(jq -ser 'sort_by(.started) | last | select(.started != null) | .name' /tmp/backups.jsonl)

# 마지막 동기화 시각만으로는 개별 metadata 동기화 성공을 보장할 수 없다.
while :; do
  backups=$(kube "$api$base/backups?labelSelector=velero.io%2Fschedule-name%3Dpvc-data")
  actual=$(jq -r '[.items[] | select(.status.phase == "Completed")] | sort_by(.status.startTimestamp) | last | .metadata.name // ""' <<<"$backups")
  [[ "$actual" == "$expected" ]] && break
  (( SECONDS < deadline )) || { echo 'S3 and Velero backup metadata did not converge' >&2; exit 1; }
  sleep 5
done

# 같은 클러스터에서 재시도할 때 이미 존재하는 Restore를 재사용한다.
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
      echo "Restore completed from $expected"
      exit 0
      ;;
    Failed|PartiallyFailed|FailedValidation)
      echo "Restore failed: $phase" >&2
      exit 1
      ;;
  esac
  (( SECONDS < deadline )) || { echo 'Restore timed out' >&2; exit 1; }
  sleep 5
done
