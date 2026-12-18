import { createServer } from 'node:http';
import type { queueHealth, WorkerMetrics } from './operations.js';

type Window = ReturnType<WorkerMetrics['snapshot']> &
  Awaited<ReturnType<typeof queueHealth>>;

// Only export fixed numeric series. Scraping never touches MySQL or the model.
export function workerMonitor() {
  let body = '';
  let unavailableSince = 0;
  function publish(result: Window, now = Math.floor(Date.now() / 1000)) {
    unavailableSince =
      result.pending && result.counts.unavailable && !result.counts.completed
        ? unavailableSince || now
        : 0;
    const gauges = {
      last_snapshot_timestamp_seconds: now,
      pending_reviews: result.pending,
      due_reviews: result.due,
      failed_reviews: result.failed,
      oldest_overdue_seconds: result.overdue_seconds,
      gateway_unavailable_seconds: unavailableSince
        ? now - unavailableSince
        : 0,
      terminal_per_minute: result.terminal_per_minute,
      success_ratio: result.success_rate,
      mean_attempt_seconds:
        result.mean_attempt_ms === null ? null : result.mean_attempt_ms / 1000,
    };
    body = Object.entries(gauges)
      .filter(([, v]) => v !== null)
      .map(
        ([name, v]) =>
          '# TYPE lms_absa_' +
          name +
          ' gauge\nlms_absa_' +
          name +
          ' ' +
          v +
          '\n',
      )
      .join('');
  }
  const server = createServer((req, res) => {
    if (req.method !== 'GET' || req.url !== '/metrics') {
      res.writeHead(404).end();
      return;
    }
    res
      .writeHead(200, {
        'Content-Type': 'text/plain; version=0.0.4; charset=utf-8',
        'Cache-Control': 'no-store',
      })
      .end(body);
  });
  return { publish, server };
}
