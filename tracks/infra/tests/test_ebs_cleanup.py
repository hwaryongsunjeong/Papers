import importlib.util
import json
import os
import pathlib
import subprocess
import unittest
from unittest.mock import patch


SCRIPT = pathlib.Path(__file__).resolve().parents[3] / "infra/operations/codebuild/ebs_cleanup.py"
spec = importlib.util.spec_from_file_location("ebs_cleanup_tested", SCRIPT)
cleanup = importlib.util.module_from_spec(spec)
spec.loader.exec_module(cleanup)

BUILD_ID = "11111111-1111-1111-1111-111111111111"
VOLUME = {"volume_id": "vol-12345678", "snapshot_id": "snap-12345678"}


class CleanupTest(unittest.TestCase):
    def run_cleanup(self, snapshot=None, cluster_gone=True, attached=False):
        deleted = []
        snapshot = snapshot or {"OwnerId": "123456789012", "State": "completed", "VolumeId": "vol-12345678"}

        def aws(*args):
            if args[:2] == ("ssm", "get-parameter"):
                return {"Parameter": {"Value": "backup-bucket"}}
            if args[:2] == ("s3api", "get-object"):
                pathlib.Path(args[-1]).write_text(json.dumps({"backup": f"pvc-data-{BUILD_ID}", "volumes": [VOLUME]}))
                return {}
            if args[:2] == ("ec2", "describe-snapshots"):
                return {"Snapshots": [snapshot]}
            raise AssertionError(args)

        def run(args, **kwargs):
            if args[1:3] == ["eks", "describe-cluster"]:
                return subprocess.CompletedProcess(args, 1 if cluster_gone else 0, "", "ResourceNotFoundException" if cluster_gone else "")
            if args[1:3] == ["ec2", "describe-volumes"]:
                return subprocess.CompletedProcess(args, 0, json.dumps({"Volumes": [{"State": "in-use" if attached else "available", "Attachments": [{}] if attached else []}]}), "")
            if args[1:3] == ["ec2", "delete-volume"]:
                deleted.append(args[-1])
                return subprocess.CompletedProcess(args, 0, "", "")
            raise AssertionError(args)

        env = {"BACKUP_BUILD_ID": BUILD_ID, "IS_DESTROY": "true", "EXPECTED_ACCOUNT_ID": "123456789012"}
        with patch.dict(os.environ, env), patch.object(cleanup, "aws", side_effect=aws), patch.object(cleanup.subprocess, "run", side_effect=run):
            try:
                cleanup.main()
            except RuntimeError:
                return deleted, False
        return deleted, True

    def test_verified_detached_volume_is_deleted(self):
        self.assertEqual(self.run_cleanup(), (["vol-12345678"], True))

    def test_invalid_conditions_never_delete(self):
        wrong = {"OwnerId": "123456789012", "State": "completed", "VolumeId": "vol-99999999"}
        pending = {"OwnerId": "123456789012", "State": "pending", "VolumeId": "vol-12345678"}
        other_account = {"OwnerId": "999999999999", "State": "completed", "VolumeId": "vol-12345678"}
        for kwargs in ({"snapshot": wrong}, {"snapshot": pending}, {"snapshot": other_account},
                       {"cluster_gone": False}, {"attached": True}):
            with self.subTest(kwargs=kwargs):
                self.assertEqual(self.run_cleanup(**kwargs), ([], False))


if __name__ == "__main__":
    unittest.main()
