import 'reflect-metadata';
import { randomUUID } from 'node:crypto';
import {
  Catch,
  Controller,
  Get,
  HttpException,
  Module,
  Param,
  Query,
  type ArgumentsHost,
  type ExceptionFilter,
} from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import { parse } from '@papers/server';
import { lmsIdSchema, lmsTrackQuerySchema } from '@papers/schemas';
import type { Response } from 'express';
import { Catalog } from './catalog.js';
import { Learners } from './learners.js';

@Catch()
class CatalogErrors implements ExceptionFilter {
  catch(error: unknown, host: ArgumentsHost) {
    const response = host.switchToHttp().getResponse<Response>();
    const status = error instanceof HttpException ? error.getStatus() : 503;
    const body = error instanceof HttpException ? error.getResponse() : null;
    const payload =
      body && typeof body === 'object' && 'code' in body
        ? body
        : {
            code: status === 404 ? 'NOT_FOUND' : 'SERVICE_UNAVAILABLE',
            message: '서비스에 연결할 수 없습니다. 잠시 후 다시 시도해 주세요.',
          };
    response.status(status).json({ ...payload, trace_id: randomUUID() });
  }
}
@Controller()
class CatalogController {
  constructor(
    private readonly catalog: Catalog,
    private readonly learners: Learners,
  ) {}
  @Get('v1/learners') learnersList() {
    return this.learners.list();
  }
  @Get('v1/learners/:id') learner(@Param('id') id: string) {
    return this.learners.detail(parse(lmsIdSchema, id));
  }
  @Get('v1/learners/:id/enrollments') enrollments(@Param('id') id: string) {
    return this.learners.enrollments(parse(lmsIdSchema, id));
  }
  @Get('health') health() {
    return this.catalog.health();
  }
  @Get('v1/categories') categories() {
    return this.catalog.categories();
  }
  @Get('v1/tracks') list(@Query() query: unknown) {
    return this.catalog.list(parse(lmsTrackQuerySchema, query));
  }
  @Get('v1/tracks/:id') detail(@Param('id') id: string) {
    return this.catalog.detail(parse(lmsIdSchema, id));
  }
}
@Module({ controllers: [CatalogController], providers: [Catalog, Learners] })
class AppModule {}
async function main() {
  const app = await NestFactory.create(AppModule, {
    logger: ['error', 'warn'],
  });
  app.useGlobalFilters(new CatalogErrors());
  app.enableCors({
    origin: process.env.LMS_WEB_ORIGIN ?? 'http://localhost:3001',
    methods: ['GET', 'OPTIONS'],
  });
  app.use((_req: unknown, res: Response, next: () => void) => {
    res.setHeader('Cache-Control', 'no-store');
    res.setHeader('X-Content-Type-Options', 'nosniff');
    next();
  });
  app.enableShutdownHooks();
  await app.listen(
    Number(process.env.PORT ?? 4030),
    process.env.HOST ?? '127.0.0.1',
  );
}
main().catch(() => {
  console.error('LMS startup failed; check runtime configuration');
  process.exitCode = 1;
});
