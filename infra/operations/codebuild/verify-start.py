#!/usr/bin/env python3
"""Wait for the restore gate and root Application at the selected commit."""

import json
import os
import pathlib
import subprocess
import tempfile
import time


def run(*args):
    return subprocess.run(args, check=True, stdout=subprocess.PIPE, text=True).stdout


def main():
    region = os.environ.get("TF_VAR_aws_region", "ap-northeast-1")
    revision = os.environ["CODEBUILD_RESOLVED_SOURCE_VERSION"]
    with tempfile.TemporaryDirectory(prefix="papers-start-") as tmp:
        os.environ["KUBECONFIG"] = str(pathlib.Path(tmp) / "kubeconfig")
        run("aws", "eks", "update-kubeconfig", "--name", "papers", "--region", region)
        deadline = time.monotonic() + 1800
        while time.monotonic() < deadline:
            result = subprocess.run(
                ["kubectl", "-n", "argocd", "get", "application", "root", "-o", "json"],
                capture_output=True, text=True,
            )
            if result.returncode == 0:
                status = json.loads(result.stdout).get("status", {})
                sync = status.get("sync", {})
                health = status.get("health", {})
                if health.get("status") == "Degraded":
                    raise RuntimeError(f"Root Application is degraded: {health.get('message', '')}")
                if (sync.get("revision") == revision and sync.get("status") == "Synced"
                        and health.get("status") == "Healthy"):
                    job = json.loads(run("kubectl", "-n", "velero", "get", "job", "papers-restore-check", "-o", "json"))
                    conditions = job.get("status", {}).get("conditions", [])
                    if any(item.get("type") == "Complete" and item.get("status") == "True" for item in conditions):
                        print(f"Restore gate and root Application are healthy at {revision}")
                        return
            time.sleep(10)
    raise RuntimeError("Timed out waiting for the restore gate and root Application")


if __name__ == "__main__":
    main()
