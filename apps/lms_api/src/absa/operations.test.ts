import { expect, it } from 'vitest';
import { WorkerMetrics } from './operations.js';
it('counts only terminal outcomes in throughput and success, excluding idle polls from duration', () => {
  const metrics = new WorkerMetrics();
  metrics.record('idle', 400);
  expect(metrics.snapshot(60)).toMatchObject({
    success_rate: null,
    mean_attempt_ms: null,
    terminal_per_minute: 0,
  });
  for (const status of [
    'completed',
    'retry',
    'failed',
    'unavailable',
    'obsolete',
    'database_error',
  ])
    metrics.record(status, 50);
  expect(metrics.snapshot(120)).toMatchObject({
    success_rate: 0.5,
    mean_attempt_ms: 50,
    terminal_per_minute: 1,
    counts: { unavailable: 1, database_error: 1 },
  });
});
