import 'reflect-metadata';
import { Module } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import type { NestExpressApplication } from '@nestjs/platform-express';
import { AuthRepository } from './modules/auth/auth.repository.js';
import {
  databaseHealth,
  Errors,
  initTracing,
  traceAccessLog,
  webOrigin,
} from '@papers/server';
import { Identity } from './auth.js';
import { IdentityController } from './controller.js';
import { PreferencesController } from './preferences.js';
import { SettingsController } from './settings.js';
import { AuthModule } from './modules/auth/auth.module.js';
import { AuthErrors } from './modules/auth/auth.errors.js';
import {
  CompanyAdministration,
  CompanyAdministrationController,
} from './company-administration.js';
@Module({
  controllers: [
    IdentityController,
    SettingsController,
    PreferencesController,
    CompanyAdministrationController,
  ],
  providers: [Identity, CompanyAdministration],
})
class AppModule {}
async function main() {
  initTracing('identity');
  const legacy = process.env.IDENTITY_API_MODE === 'legacy';
  const app = await NestFactory.create<NestExpressApplication>(
    legacy ? AppModule : AuthModule,
    {
      bodyParser: false,
      logger: ['error', 'warn', 'log'],
    },
  );
  app.useBodyParser('json', { limit: '1mb' });
  app.useGlobalFilters(legacy ? new Errors() : new AuthErrors());
  app.enableCors({
    origin: webOrigin(),
    credentials: true,
    methods: ['GET', 'PUT', 'POST', 'PATCH', 'DELETE', 'OPTIONS'],
    allowedHeaders: ['Content-Type', 'X-CSRF-Token', 'Idempotency-Key'],
    exposedHeaders: ['Retry-After'],
  });
  app.use(traceAccessLog('identity'));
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
  const pool = legacy ? app.get(Identity).db : app.get(AuthRepository).db;
  app.getHttpAdapter().getInstance().get('/health', databaseHealth(pool));
  app.enableShutdownHooks();
  await app.listen(
    Number(process.env.PORT ?? 4010),
    process.env.HOST ?? '127.0.0.1',
  );
}
main().catch(() => {
  console.error('identity startup failed; check runtime configuration');
  process.exitCode = 1;
});
