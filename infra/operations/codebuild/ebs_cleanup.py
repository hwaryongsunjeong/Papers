#!/usr/bin/env python3
"""Delete only detached source volumes whose snapshots are verified."""

import json
import os
import pathlib
import re
import subprocess
import tempfile


def aws(*args):
    result = subprocess.run(["aws", *args, "--output", "json"], check=True,
                            stdout=subprocess.PIPE, text=True)
    return json.loads(result.stdout)


def validate_snapshots(volumes, account):
    seen_volumes = set()
    seen_snapshots = set()
    for item in volumes:
        volume_id, snapshot_id = item["volume_id"], item["snapshot_id"]
        if not re.fullmatch(r"vol-[0-9a-f]{8,17}", volume_id) or not re.fullmatch(r"snap-[0-9a-f]{8,17}", snapshot_id):
            raise RuntimeError("Invalid volume or snapshot ID")
        if volume_id in seen_volumes or snapshot_id in seen_snapshots:
            raise RuntimeError("Duplicate volume or snapshot")
        seen_volumes.add(volume_id)
        seen_snapshots.add(snapshot_id)
        snapshots = aws("ec2", "describe-snapshots", "--snapshot-ids", snapshot_id)["Snapshots"]
        if len(snapshots) != 1:
            raise RuntimeError("Snapshot not found")
        snapshot = snapshots[0]
        if snapshot.get("OwnerId") != account or snapshot.get("State") != "completed" or snapshot.get("VolumeId") != volume_id:
            raise RuntimeError("Snapshot ownership, state or source volume does not match")


def main():
    build_id = os.environ["BACKUP_BUILD_ID"]
    if not re.fullmatch(r"[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}", build_id):
        raise RuntimeError("Invalid backup build ID")
    if os.environ.get("IS_DESTROY") != "true":
        raise RuntimeError("Cleanup requires IS_DESTROY=true")
    region = os.environ.get("TF_VAR_aws_region", "ap-northeast-1")
    os.environ["AWS_DEFAULT_REGION"] = region
    cluster = subprocess.run(["aws", "eks", "describe-cluster", "--name", "papers", "--region", region],
                             stdout=subprocess.PIPE, stderr=subprocess.PIPE, text=True)
    if cluster.returncode == 0 or "ResourceNotFoundException" not in cluster.stderr:
        raise RuntimeError("Cannot confirm EKS cluster deletion")
    bucket = aws("ssm", "get-parameter", "--name", "/papers/velero/bucket", "--region", region)["Parameter"]["Value"]
    with tempfile.TemporaryDirectory(prefix="papers-cleanup-") as tmp:
        path = pathlib.Path(tmp) / "manifest.json"
        aws("s3api", "get-object", "--bucket", bucket, "--key", f"metadata/cleanup/{build_id}.json", str(path))
        manifest = json.loads(path.read_text(encoding="utf-8"))
    if manifest.get("backup") != f"pvc-data-{build_id}" or not isinstance(manifest.get("volumes"), list):
        raise RuntimeError("Cleanup manifest does not match the backup")
    volumes = manifest["volumes"]
    validate_snapshots(volumes, os.environ["EXPECTED_ACCOUNT_ID"])
    pending = []
    for item in volumes:
        volume_id = item["volume_id"]
        result = subprocess.run(["aws", "ec2", "describe-volumes", "--volume-ids", volume_id, "--output", "json"],
                                stdout=subprocess.PIPE, stderr=subprocess.PIPE, text=True)
        if result.returncode:
            if "InvalidVolume.NotFound" in result.stderr:
                continue
            raise RuntimeError(f"Cannot describe {volume_id}: {result.stderr}")
        volume = json.loads(result.stdout)["Volumes"][0]
        if volume.get("State") != "available" or volume.get("Attachments"):
            raise RuntimeError(f"Volume is not detached and available: {volume_id}")
        pending.append(volume_id)
    for volume_id in pending:
        subprocess.run(["aws", "ec2", "delete-volume", "--volume-id", volume_id], check=True)
        print(f"Deleted source volume {volume_id}")
    print("Source volume cleanup completed")


if __name__ == "__main__":
    main()
