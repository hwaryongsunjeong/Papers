"""Cancellation uses real DB transactions + HTTP routes, without GPU workloads."""
import tempfile
import threading
import unittest
from pathlib import Path

from fastapi.testclient import TestClient
from api.app import create_app
from common.config import DbSettings
from common.contracts import Actor
from db.repository import AiLabRepository, RunCancelled
from runner.adapters import SimulationRunner
from runner.executor import RunExecutor


class CancellationTest(unittest.TestCase):
    def setUp(self):
        self.tmp = tempfile.TemporaryDirectory()
        self.repo = AiLabRepository(DbSettings(backend='sqlite', sqlite_path=str(Path(self.tmp.name) / 'test.db')))
        self.repo.seed_defaults(Path(__file__).resolve().parents[1] / 'datasets')
        self.entered, self.unblock = threading.Event(), threading.Event()
        self.releasing, self.release_done = threading.Event(), threading.Event()
        owner = self

        class BlockingRunner(SimulationRunner):
            calls = 0
            def evaluate_prompt(self, *args, **kwargs):
                self.calls += 1
                owner.entered.set()
                if not owner.unblock.wait(5):
                    raise TimeoutError('test unblock missing')
                return super().evaluate_prompt(*args, **kwargs)
            def release(self):
                owner.releasing.set()
                if not owner.release_done.wait(5):
                    raise TimeoutError('test cleanup missing')

        self.runner = BlockingRunner()
        self.executor = RunExecutor(self.repo, self.runner)
        def actor(request):
            request.state.csrf_token = 'fixture-token'
            return Actor(id=request.headers.get('x-user', 'owner'), name='LAB', role='STAFF',
                         department_key=request.headers.get('x-dept', 'lab'))
        self.client = TestClient(create_app(repo=self.repo, executor=self.executor, actor_resolver=actor,
                                           upload_dir=Path(self.tmp.name)))
        self.headers = {'X-CSRF-Token': 'fixture-token'}
        ds = self.client.get('/v1/datasets').json()['items'][0]['dataset_id']
        models = self.client.get('/v1/models').json()['items']
        self.body = {'dataset_id': ds, 'model_ids': [m['candidate_model_id'] for m in models[:3]],
                     'guardrail': False, 'requests_per_second': 1, 'context_mode': 'none'}

    def tearDown(self):
        self.unblock.set()
        self.release_done.set()
        for t in list(self.executor._threads.values()):
            t.join(5)
        self.tmp.cleanup()

    def start(self):
        response = self.client.post('/v1/runs', json=self.body)
        self.assertEqual(response.status_code, 201, response.text)
        run_id = response.json()['run_id']
        self.assertTrue(self.entered.wait(3))
        return run_id

    def test_cancel_waits_for_cleanup_blocks_late_results_and_resume(self):
        run_id = self.start()
        thread = self.executor._threads[run_id]
        url = f'/v1/runs/{run_id}/cancel'
        self.assertEqual(self.client.post(url).status_code, 403)
        self.assertEqual(self.client.post(url, headers={**self.headers, 'x-user': 'other'}).status_code, 404)
        self.assertEqual(self.client.post(url, headers={**self.headers, 'x-dept': 'service'}).status_code, 403)
        for _ in range(2):
            response = self.client.post(url, headers=self.headers)
            self.assertEqual(response.status_code, 202, response.text)
            self.assertEqual(response.json()['status'], 'cancelling')
        # A second repository instance sees the durable request after reload/restart.
        reopened = AiLabRepository(self.repo.settings)
        self.assertEqual(reopened.get_run_for_user('owner', run_id)['status'], 'cancelling')
        self.assertEqual(self.client.post('/v1/runs', json=self.body).status_code, 409)
        self.unblock.set()
        self.assertTrue(self.releasing.wait(3))
        self.assertEqual(self.client.get('/v1/runs/current').json()['status'], 'cancelling')
        self.release_done.set()
        thread.join(5)
        self.assertFalse(thread.is_alive())
        current = self.client.get('/v1/runs/current').json()
        self.assertEqual(current['status'], 'cancelled')
        self.assertEqual(self.runner.calls, 1)
        self.assertTrue(all(slot['progress']['done'] == 0 for slot in current['slots']))
        self.repo.finish_run(run_id, 'done')
        self.assertEqual(self.repo.get_run_for_user('owner', run_id)['status'], 'cancelled')
        self.assertEqual(self.client.post(f'/v1/runs/{run_id}/resume').status_code, 409)
        self.assertEqual(self.client.post(f'/v1/runs/{run_id}/reports', json={'scope': 'all'}).status_code, 409)
        self.assertEqual(self.client.post(url, headers=self.headers).json()['status'], 'cancelled')

    def test_completed_run_cannot_be_cancelled(self):
        self.executor.runner = SimulationRunner()
        self.executor.sync = True
        run = self.client.post('/v1/runs', json=self.body).json()
        self.assertEqual(run['status'], 'done')
        self.assertEqual(self.client.post(f"/v1/runs/{run['run_id']}/cancel", headers=self.headers).status_code, 409)

    def test_cancellation_before_loading_does_not_start_model(self):
        self.executor.submit = lambda *_: None
        run = self.client.post('/v1/runs', json=self.body).json()
        self.client.post(f"/v1/runs/{run['run_id']}/cancel", headers=self.headers)
        self.executor.execute_run(run['run_id'], 'owner')
        self.assertFalse(self.entered.is_set())
        self.assertEqual(self.repo.get_run_for_user('owner', run['run_id'])['status'], 'cancelled')

    def test_cleanup_failure_remains_cancelling(self):
        run_id = self.start()
        thread = self.executor._threads[run_id]
        self.runner.last_release_errors = ['fixture cleanup failed']
        self.client.post(f'/v1/runs/{run_id}/cancel', headers=self.headers)
        self.unblock.set()
        self.release_done.set()
        thread.join(5)
        self.assertEqual(self.repo.get_run_for_user('owner', run_id)['status'], 'cancelling')
        self.assertFalse(self.repo.mark_run_resuming(run_id, 'owner'))

    def test_loading_checkpoint_releases_without_sending_prompts(self):
        owner = self
        class LoadingRunner(SimulationRunner):
            def prepare_cancellable(self, model, check_cancelled):
                owner.entered.set()
                owner.unblock.wait(5)
                check_cancelled()
                raise AssertionError('cancelled load continued')
            def release(self):
                owner.releasing.set()
        self.executor.runner = LoadingRunner()
        run_id = self.start()
        thread = self.executor._threads[run_id]
        self.client.post(f'/v1/runs/{run_id}/cancel', headers=self.headers)
        self.unblock.set()
        thread.join(5)
        self.assertTrue(self.releasing.is_set())
        self.assertEqual(self.repo.get_run_for_user('owner', run_id)['status'], 'cancelled')

    def test_paced_queue_stops_without_extra_requests(self):
        self.runner.is_simulation = False
        self.body['requests_per_second'] = 100
        self.executor.max_concurrent_requests = 2
        run_id = self.start()
        thread = self.executor._threads[run_id]
        self.client.post(f'/v1/runs/{run_id}/cancel', headers=self.headers)
        calls_at_cancel = self.runner.calls
        self.unblock.set()
        self.release_done.set()
        thread.join(5)
        self.assertFalse(thread.is_alive())
        self.assertEqual(self.runner.calls, calls_at_cancel)
        self.assertEqual(self.repo.get_run_for_user('owner', run_id)['status'], 'cancelled')

    def test_vllm_health_wait_cancels_and_never_scales_shared_qwen(self):
        import httpx
        from common.config import LlmEndpointSettings
        from runner.adapters import VllmSwapRunner
        scaled = []
        state = {'vllm-ailab-qwen14b': 0, 'vllm-shared': 1}
        cancelled = threading.Event()
        class Scaler:
            def list_candidate_deployments(self):
                return list(state)
            def scale(self, name, count):
                scaled.append((name, count))
                state[name] = count
            def get_scale(self, name):
                return state[name], state[name]
        def health(request):
            cancelled.set()
            return httpx.Response(503)
        def check():
            if cancelled.is_set():
                raise RunCancelled()
        ep = LlmEndpointSettings(base_url='http://fixture/v1', api_key='fixture', model='fixture')
        runner = VllmSwapRunner(ep, ep, scaler=Scaler(), poll_interval_sec=0.01,
                               health_transport=httpx.MockTransport(health))
        with self.assertRaises(RunCancelled):
            runner.prepare_cancellable({'default_inference_options': {'deployment_name': 'vllm-ailab-qwen14b'}}, check)
        self.assertEqual(state['vllm-ailab-qwen14b'], 0)
        self.assertEqual(state['vllm-shared'], 1)
        self.assertFalse(any(name == 'vllm-shared' for name, _ in scaled))
