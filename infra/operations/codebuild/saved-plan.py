"""S3에서 한 번에 받은 plan 본문과 메타데이터를 대조하고 버전을 출력한다."""

import hashlib
import json
import os
from pathlib import Path
import re
import sys


def main():
    response_path, plan_path = map(Path, sys.argv[1:])
    response = json.loads(response_path.read_text())
    plan_id = os.environ["PLAN_KEY"].removesuffix(".tfplan")
    expected = {
        "commit": os.environ["CODEBUILD_RESOLVED_SOURCE_VERSION"],
        "root": os.environ["TF_ROOT"],
        "account": os.environ["EXPECTED_ACCOUNT_ID"],
        "state-bucket": os.environ["STATE_BUCKET"],
        "plan-build-id": f"papers-terraform-plan:{plan_id}",
        "terraform": os.environ["TERRAFORM_VERSION"],
        "platform": os.environ["TERRAFORM_PLATFORM"],
    }
    metadata = response.get("Metadata", {})
    version = response.get("VersionId")
    if not isinstance(version, str) or not version or version in ("None", "null"):
        raise SystemExit("Saved plan version missing")
    if any(metadata.get(key) != value for key, value in expected.items()):
        raise SystemExit("Saved plan metadata mismatch")

    digest = metadata.get("sha256", "")
    if not re.fullmatch(r"[0-9a-f]{64}", digest):
        raise SystemExit("Saved plan hash missing or invalid")
    if hashlib.sha256(plan_path.read_bytes()).hexdigest() != digest:
        raise SystemExit("Saved plan hash mismatch")
    print(version)


if __name__ == "__main__":
    main()
