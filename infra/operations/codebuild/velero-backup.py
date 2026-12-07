#!/usr/bin/env python3
"""Create a Velero backup and fail unless every bound PVC has a successful snapshot."""

import gzip
import json
import os
import pathlib
import subprocess
import tempfile
import time

from ebs_cleanup import validate_snapshots


def run(*args):
    return subprocess.run(args, check=True, stdout=subprocess.PIPE, text=True).stdout


def kubectl_json(*args):
    return json.loads(run("kubectl", *args, "-o", "json"))


def pvc_inventory():
    claims = kubectl_json("get", "pvc", "--all-namespaces")["items"]
    volumes = {item["metadata"]["name"]: item for item in kubectl_json("get", "pv")["items"]}
    inventory = {}
    for claim in claims:
        name = claim["metadata"]["name"]
        namespace = claim["metadata"]["namespace"]
        volume_name = claim.get("spec", {}).get("volumeName")
        volume = volumes.get(volume_name)
        if claim.get("status", {}).get("phase") != "Bound" or volume is None:
            raise RuntimeError(f"PVC is not bound: {namespace}/{name}")
        csi = volume.get("spec", {}).get("csi", {})
        if csi.get("driver") != "ebs.csi.aws.com" or not csi.get("volumeHandle"):
            raise RuntimeError(f"PVC is not backed by EBS CSI: {namespace}/{name}")
        inventory[(namespace, name)] = (volume_name, csi["volumeHandle"])
    return inventory


def verify_volume_info(inventory, volume_info):
    expected = {claim: volume[0] for claim, volume in inventory.items()}
    completed = {}
    snapshots = {}
    for item in volume_info:
        claim = (item.get("pvcNamespace"), item.get("pvcName"))
        snapshot = item.get("csiSnapshotInfo") or {}
        if (item.get("backupMethod") == "CSISnapshot" and not item.get("skipped")
                and item.get("result") in (None, "succeeded")
                and snapshot.get("driver") == "ebs.csi.aws.com"
                and snapshot.get("ReadyToUse") is True and snapshot.get("snapshotHandle")):
            if claim in completed:
                raise RuntimeError("Duplicate backup volume result")
            completed[claim] = item.get("pvName")
            snapshots[claim] = snapshot["snapshotHandle"]
    if completed != expected:
        raise RuntimeError("Backup volume results do not match the PVC inventory")
    return snapshots


def main():
    region = os.environ.get("TF_VAR_aws_region", "ap-northeast-1")
    os.environ["AWS_DEFAULT_REGION"] = region
    build_id = os.environ["CODEBUILD_BUILD_ID"].split(":", 1)[1]
    backup_name = f"pvc-data-{build_id}"
    with tempfile.TemporaryDirectory(prefix="papers-backup-") as tmp:
        os.environ["KUBECONFIG"] = str(pathlib.Path(tmp) / "kubeconfig")
        run("aws", "eks", "update-kubeconfig", "--name", "papers", "--region", region)
        services = kubectl_json("get", "services", "--all-namespaces")["items"]
        ingresses = kubectl_json("get", "ingresses", "--all-namespaces")["items"]
        if ingresses or any(service.get("spec", {}).get("type") == "LoadBalancer" for service in services):
            raise RuntimeError("LoadBalancer/Ingress cleanup is not implemented; refusing shutdown")
        before = pvc_inventory()
        bsl = kubectl_json("-n", "velero", "get", "backupstoragelocation", "default")
        if bsl.get("status", {}).get("phase") != "Available":
            raise RuntimeError("Velero backup storage location is not available")
        bucket = bsl["spec"]["objectStorage"]["bucket"]
        prefix = bsl["spec"]["objectStorage"].get("prefix", "")
        if prefix:
            raise RuntimeError("Unexpected Velero storage prefix")
        run("kubectl", "-n", "velero", "exec", "deployment/velero", "--", "/velero",
            "backup", "create", backup_name, "--from-schedule", "pvc-data")
        deadline = time.monotonic() + 1500
        while True:
            backup = kubectl_json("-n", "velero", "get", "backup", backup_name)
            phase = backup.get("status", {}).get("phase", "")
            if phase == "Completed":
                break
            if phase in {"Failed", "PartiallyFailed", "FailedValidation"}:
                raise RuntimeError(f"Velero backup failed: {phase}")
            if time.monotonic() >= deadline:
                raise RuntimeError("Timed out waiting for Velero backup")
            time.sleep(5)
        if before != pvc_inventory():
            raise RuntimeError("PVC inventory changed during backup")
        snapshots = {}
        if before:
            key = f"backups/{backup_name}/{backup_name}-volumeinfo.json.gz"
            volume_file = pathlib.Path(tmp) / "volumeinfo.json.gz"
            run("aws", "s3api", "get-object", "--bucket", bucket, "--key", key, str(volume_file))
            with gzip.open(volume_file, "rt", encoding="utf-8") as stream:
                volume_info = json.load(stream)
            # Velero volumeinfo에는 EBS volumeHandle이 없다. PVC/PV 이름과
            # 스냅샷 결과를 대조하고 EBS ID 변경은 전후 inventory에서 감지한다.
            snapshots = verify_volume_info(before, volume_info)
        manifest = {"backup": backup_name, "volumes": [
            {"volume_id": volume_id, "snapshot_id": snapshots[claim]}
            for claim, (_, volume_id) in before.items()
        ]}
        validate_snapshots(manifest["volumes"], os.environ["EXPECTED_ACCOUNT_ID"])
        manifest_file = pathlib.Path(tmp) / "cleanup.json"
        manifest_file.write_text(json.dumps(manifest), encoding="utf-8")
        run("aws", "s3api", "put-object", "--bucket", bucket,
            "--key", f"metadata/cleanup/{build_id}.json", "--body", str(manifest_file),
            "--if-none-match", "*", "--server-side-encryption", "AES256")
        print(f"Velero backup completed and verified: {backup_name}")


if __name__ == "__main__":
    main()
