"""Render an unscheduled synthetic-only evaluation Job from the GitOps worker image."""
import json
import re
from pathlib import Path

import yaml

resources = Path(__file__).resolve().parents[2] / "argocd/applications/lms-api/resources"
with (resources / "deployment.yaml").open() as stream:
    deployments = {
        item["metadata"]["name"]: item["spec"]["template"]["spec"]
        for item in yaml.safe_load_all(stream)
        if item["kind"] == "Deployment"
    }
pod = deployments["lms-absa"]
if pod["serviceAccountName"] != "lms-absa-client":
    raise SystemExit("Expected the dedicated ABSA client identity")
worker = pod["containers"][0]
image = worker["image"]
if image != deployments["lms-api"]["containers"][0]["image"] or not re.fullmatch(
    r"[0-9]+\.dkr\.ecr\.us-east-1\.amazonaws\.com/papers/lms-api:[a-f0-9]{40}", image
):
    raise SystemExit("Expected the same commit-pinned LMS API and worker images")
env = {item["name"]: item for item in worker["env"]}
# Build a new container from an allowlist. Never inherit envFrom, DB secrets or worker flags.
container = {
    "name": "evaluation",
    "image": image,
    "command": ["node", "scripts/evaluate-absa.mjs", "--run"],
    "env": [env["LMS_ABSA_URL"], env["LMS_ABSA_TOKEN"]],
    "resources": worker["resources"],
    "securityContext": worker["securityContext"],
}
name = "lms-absa-evaluation"
job = {
    "apiVersion": "batch/v1",
    "kind": "Job",
    "metadata": {"namespace": "lms", "generateName": name + "-"},
    "spec": {
        "backoffLimit": 0,
        "activeDeadlineSeconds": 8100,
        "ttlSecondsAfterFinished": 86400,
        "template": {
            "metadata": {"labels": {"app.kubernetes.io/name": name}},
            "spec": {
                "serviceAccountName": pod["serviceAccountName"],
                "restartPolicy": "Never",
                "automountServiceAccountToken": False,
                "securityContext": {
                    "runAsNonRoot": True,
                    "runAsUser": 1000,
                    "seccompProfile": {"type": "RuntimeDefault"},
                },
                "containers": [container],
            },
        },
    },
}
print(json.dumps(job, indent=2))
