import { createServer } from 'node:http';
import type { queueHealth } from './monitor.js';

type Samples = ReturnType<typeof queueHealth>;
type Lane = Samples[number]['lane'];

const seconds = () => Math.floor(Date.now() / 1000);

export function reportMetrics() {
  let snapshot: Samples = [];
  let updated = 0;
  const failures = { course: 0, learning: 0 };

  // Scrapes never query the database or expose job, document or user IDs.
  const server = createServer((req, res) => {
    if (req.method !== 'GET' || req.url !== '/metrics') {
      res.writeHead(404).end();
      return;
    }
    if (!updated) {
      res.writeHead(503).end();
      return;
    }
    const lines = [
      `document_report_last_snapshot_timestamp_seconds ${updated}`,
    ];
    for (const { lane, full, delayed } of snapshot) {
      const labels = `{lane="${lane}"}`;
      lines.push(
        `document_report_full${labels} ${Number(full)}`,
        `document_report_delayed${labels} ${Number(delayed)}`,
        `document_report_last_failure_timestamp_seconds${labels} ${failures[lane]}`,
      );
    }
    res
      .writeHead(200, {
        'Content-Type': 'text/plain; version=0.0.4; charset=utf-8',
        'Cache-Control': 'no-store',
      })
      .end(lines.join('\n') + '\n');
  });
  return {
    server,
    publish(samples: Samples, now = seconds()) {
      snapshot = samples;
      updated = now;
    },
    failed(lane: Lane, now = seconds()) {
      failures[lane] = now;
    },
  };
}
