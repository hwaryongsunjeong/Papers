import importlib.util
import pathlib
import sys
import unittest


SCRIPT = pathlib.Path(__file__).resolve().parents[3] / "infra/operations/codebuild/velero-backup.py"
sys.path.insert(0, str(SCRIPT.parent))
spec = importlib.util.spec_from_file_location("velero_backup", SCRIPT)
backup = importlib.util.module_from_spec(spec)
spec.loader.exec_module(backup)


class VolumeInfoTest(unittest.TestCase):
    def setUp(self):
        self.inventory = {("papers", "data"): ("pvc-123", "vol-123")}
        self.result = {
            "pvcName": "data", "pvcNamespace": "papers", "pvName": "pvc-123",
            "backupMethod": "CSISnapshot", "skipped": False,
            "csiSnapshotInfo": {"snapshotHandle": "snap-123", "driver": "ebs.csi.aws.com", "ReadyToUse": True},
            "pvInfo": {"reclaimPolicy": "Delete", "labels": {}},
        }

    def test_velero_result_without_volume_handle(self):
        backup.verify_volume_info(self.inventory, [self.result])

    def test_failure_and_wrong_pv_are_rejected(self):
        for field, value in (("result", "failed"), ("pvName", "pvc-other")):
            with self.subTest(field=field), self.assertRaises(RuntimeError):
                backup.verify_volume_info(self.inventory, [{**self.result, field: value}])

    def test_duplicate_result_is_rejected(self):
        with self.assertRaises(RuntimeError):
            backup.verify_volume_info(self.inventory, [self.result, self.result])

    def test_snapshot_must_be_ready(self):
        result = {**self.result, "csiSnapshotInfo": {**self.result["csiSnapshotInfo"], "ReadyToUse": False}}
        with self.assertRaises(RuntimeError):
            backup.verify_volume_info(self.inventory, [result])


if __name__ == "__main__":
    unittest.main()
