import 'reflect-metadata';
import { Module } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import type { NestExpressApplication } from '@nestjs/platform-express';
import { DocumentsV2 } from './v2/documents.js';
import {
  databaseHealth,
  Errors,
  initTracing,
  traceAccessLog,
  webOrigin,
} from '@papers/server';
import { DocumentV2Module, DocumentErrors } from './v2/module.js';
import { IdentityGateway } from './identity.js';
import { Documents } from './documents.js';
import { Catalog } from './catalog.js';
import { ActivityController } from './activity.js';
import { DocumentController } from './controller.js';
@Module({
  controllers: [ActivityController, DocumentController],
  providers: [IdentityGateway, Documents, Catalog],
})
class AppModule {}
async function main() {
  initTracing('document');
  const legacy = process.env.DOCUMENT_API_MODE === 'legacy';
  const app = await NestFactory.create<NestExpressApplication>(
    legacy ? AppModule : DocumentV2Module,
    {
      bodyParser: false,
      logger: ['error', 'warn', 'log'],
    },
  );
  app.useBodyParser('json', { limit: '1mb' });
  app.useGlobalFilters(legacy ? new Errors() : new DocumentErrors());
  app.enableCors({
    origin: webOrigin(),
    credentials: true,
    methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
    allowedHeaders: ['Content-Type', 'X-CSRF-Token'],
  });
  app.use(traceAccessLog('document'));
  app.use(
    (
      _req: unknown,
      res: { setHeader: (key: string, value: string) => void },
      next: () => void,
    ) => {
      res.setHeader('Cache-Control', 'no-store');
      res.setHeader('X-Content-Type-Options', 'nosniff');
      next();
    },
  );
  const pool = legacy ? app.get(Documents).db : app.get(DocumentsV2).db;
  app.getHttpAdapter().getInstance().get('/health', databaseHealth(pool));
  app.enableShutdownHooks();
  await app.listen(
    Number(process.env.PORT ?? 4020),
    process.env.HOST ?? '127.0.0.1',
  );
}
main().catch(() => {
  console.error('document startup failed; check runtime configuration');
  process.exitCode = 1;
});
