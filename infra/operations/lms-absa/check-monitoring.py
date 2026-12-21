"""Validate the ABSA scrape path and alerts locally with PyYAML and promtool."""

from pathlib import Path
from subprocess import run
from tempfile import TemporaryDirectory

import yaml


resources = Path(__file__).resolve().parents[2] / 'argocd/applications/lms-api/resources'


def manifests(name):
    return list(yaml.safe_load_all((resources / name).read_text(encoding='utf-8')))


policy, monitor, rules = manifests('absa-monitoring.yaml')
worker = next(d['spec'] for d in manifests('deployment.yaml')
              if d and d['kind'] == 'Deployment' and d['metadata']['name'] == 'lms-absa')
port = worker['template']['spec']['containers'][0]['ports'][0]
if not worker['selector'] == policy['spec']['podSelector'] == monitor['spec']['selector']:
    raise ValueError('ABSA selectors differ')
if (port['name'] != monitor['spec']['podMetricsEndpoints'][0]['port']
        or port['containerPort'] != policy['spec']['ingress'][0]['ports'][0]['port']):
    raise ValueError('ABSA scrape port mismatch')


def case(replicas, stale, unhealthy):
    series = [dict(series='kube_deployment_spec_replicas{namespace="lms",deployment="lms-absa"}',
                   values=f'{replicas}+0x12')]
    if not stale:
        series.append(dict(series='lms_absa_last_snapshot_timestamp_seconds{namespace="lms"}',
                           values='0+60x12'))
    for name, value in [('oldest_overdue_seconds', 900), ('gateway_unavailable_seconds', 300),
                        ('failed_reviews', 1)]:
        series.append(dict(series='lms_absa_' + name + '{namespace="lms"}',
                           values=f'{value if unhealthy else 0}+0x12'))
    checks = []
    for rule in rules['spec']['groups'][0]['rules']:
        labels = {'namespace': 'lms', 'severity': 'warning'}
        silent = rule['alert'] == 'LmsAbsaWorkerSilent'
        if silent:
            labels['deployment'] = 'lms-absa'
        expected = []
        if replicas and (stale if silent else unhealthy):
            expected.append(dict(exp_labels=labels, exp_annotations=rule['annotations']))
        checks.append(dict(eval_time='10m', alertname=rule['alert'], exp_alerts=expected))
    return dict(interval='1m', input_series=series, alert_rule_test=checks)


with TemporaryDirectory() as directory:
    path = Path(directory)
    (path / 'rules.yaml').write_text(yaml.safe_dump(rules['spec']), encoding='utf-8')
    tests = [case(0, True, True), case(1, False, False), case(1, True, False), case(1, False, True)]
    (path / 'test.yaml').write_text(yaml.safe_dump(dict(rule_files=['rules.yaml'], tests=tests)),
                                    encoding='utf-8')
    run(['promtool', 'check', 'rules', 'rules.yaml'], cwd=path, check=True)
    run(['promtool', 'test', 'rules', 'test.yaml'], cwd=path, check=True)
