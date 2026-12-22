export async function register() {
  if (
    process.env.NEXT_RUNTIME !== 'nodejs' ||
    !process.env.OTEL_EXPORTER_OTLP_ENDPOINT ||
    process.env.OTEL_SDK_DISABLED === 'true'
  ) {
    return;
  }

  const [
    { NodeSDK },
    { OTLPTraceExporter },
    { HttpInstrumentation },
    { UndiciInstrumentation },
  ] = await Promise.all([
    import('@opentelemetry/sdk-node'),
    import('@opentelemetry/exporter-trace-otlp-http'),
    import('@opentelemetry/instrumentation-http'),
    import('@opentelemetry/instrumentation-undici'),
  ]);

  const ignored = new Set(['/health', '/healthz', '/readyz', '/api/health']);
  const sdk = new NodeSDK({
    serviceName: process.env.OTEL_SERVICE_NAME || 'papers-web',
    traceExporter: new OTLPTraceExporter(),
    instrumentations: [
      new HttpInstrumentation({
        ignoreIncomingRequestHook: (req) => {
          const url = req.url?.split('?')[0] ?? '';
          return (
            ignored.has(url) ||
            url.startsWith('/_next/static/') ||
            url.startsWith('/_next/image')
          );
        },
      }),
      new UndiciInstrumentation(),
    ],
  });

  sdk.start();
}
