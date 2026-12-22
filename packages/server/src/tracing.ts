import { trace } from '@opentelemetry/api';
import { OTLPTraceExporter } from '@opentelemetry/exporter-trace-otlp-http';
import { ExpressInstrumentation } from '@opentelemetry/instrumentation-express';
import { HttpInstrumentation } from '@opentelemetry/instrumentation-http';
import { MySQL2Instrumentation } from '@opentelemetry/instrumentation-mysql2';
import { UndiciInstrumentation } from '@opentelemetry/instrumentation-undici';
import { NodeSDK } from '@opentelemetry/sdk-node';
import type { Request, Response } from 'express';

let started = false;

const IGNORED_PATHS = new Set(['/health', '/healthz', '/readyz', '/metrics']);

export function initTracing(defaultServiceName: string): void {
  if (started) return;
  if (
    !process.env.OTEL_EXPORTER_OTLP_ENDPOINT ||
    process.env.OTEL_SDK_DISABLED === 'true'
  ) {
    return;
  }
  started = true;
  if (!process.env.OTEL_SERVICE_NAME) {
    process.env.OTEL_SERVICE_NAME = defaultServiceName;
  }

  const sdk = new NodeSDK({
    serviceName: process.env.OTEL_SERVICE_NAME,
    traceExporter: new OTLPTraceExporter(),
    instrumentations: [
      new HttpInstrumentation({
        ignoreIncomingRequestHook: (req) => {
          const url = req.url?.split('?')[0] ?? '';
          return IGNORED_PATHS.has(url);
        },
      }),
      new ExpressInstrumentation(),
      new MySQL2Instrumentation(),
      new UndiciInstrumentation(),
    ],
  });

  sdk.start();

  const shutdown = () => {
    void sdk.shutdown().catch(() => {});
  };
  process.once('SIGTERM', shutdown);
  process.once('SIGINT', shutdown);
}

export function traceAccessLog(defaultServiceName: string) {
  const service = process.env.OTEL_SERVICE_NAME || defaultServiceName;
  return (req: Request, res: Response, next: () => void) => {
    const path = req.path || req.url?.split('?')[0] || '';
    if (IGNORED_PATHS.has(path)) {
      next();
      return;
    }
    const startNs = process.hrtime.bigint();
    res.on('finish', () => {
      const span = trace.getActiveSpan();
      const traceId = span?.spanContext().traceId;
      if (!traceId) return;
      const durationMs =
        Number(process.hrtime.bigint() - startNs) / 1_000_000;
      console.log(
        JSON.stringify({
          level: res.statusCode >= 500 ? 'error' : 'info',
          service,
          method: req.method,
          path,
          status: res.statusCode,
          duration_ms: Math.round(durationMs * 100) / 100,
          trace_id: traceId,
        }),
      );
    });
    next();
  };
}
