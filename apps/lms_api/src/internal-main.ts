import 'reflect-metadata';
import { randomUUID } from 'node:crypto';
import {
  Controller,
  Get,
  Param,
  Query,
  Req,
  Module,
  Catch,
  HttpException,
  type ExceptionFilter,
  type ArgumentsHost,
} from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import {
  equal,
  fail,
  initTracing,
  parse,
  traceAccessLog,
} from '@papers/server';
import { lmsIdSchema } from '@papers/schemas';
import type { Request, Response } from 'express';
import { Recovery } from './recovery.js';
import { Learners } from './learners.js';
function token() {
  const key = process.env.LMS_DOCUMENT_TOKEN;
  if (!key || key.length < 32) throw new Error('Internal credential required');
  return key;
}
function authorize(req: Request) {
  const key = token();
  const header = req.get('authorization') ?? '';
  if (!equal(header.startsWith('Bearer ') ? header.slice(7) : '', key))
    fail(401, 'INTERNAL_UNAUTHORIZED', '내부 호출 인증이 필요합니다.');
  return key;
}
@Controller('internal/v1')
class InternalController {
  constructor(
    private readonly learners: Learners,
    private readonly recovery: Recovery,
  ) {}
  @Get('reference') reference(@Req() req: Request, @Query() query: unknown) {
    return this.recovery.reference(query, authorize(req));
  }
  @Get('learning-logs') logs(@Req() req: Request, @Query() query: unknown) {
    return this.recovery.logs(query, authorize(req));
  }
  @Get('learners/:id/consent') read(
    @Param('id') id: string,
    @Req() req: Request,
  ) {
    authorize(req);
    return this.learners.currentConsent(parse(lmsIdSchema, id));
  }
}
@Catch()
class Errors implements ExceptionFilter {
  catch(error: unknown, host: ArgumentsHost) {
    const status = error instanceof HttpException ? error.getStatus() : 503;
    const detail = error instanceof HttpException ? error.getResponse() : null;
    host
      .switchToHttp()
      .getResponse<Response>()
      .status(status)
      .json({
        ...(detail && typeof detail === 'object'
          ? detail
          : {
              code: 'SERVICE_UNAVAILABLE',
              message: '내부 정보를 확인할 수 없습니다.',
            }),
        trace_id: randomUUID(),
      });
  }
}
@Module({ controllers: [InternalController], providers: [Learners, Recovery] })
class InternalModule {}
async function main() {
  initTracing('lms-internal');
  token();
  const app = await NestFactory.create(InternalModule, {
    logger: ['error', 'warn'],
  });
  app.useGlobalFilters(new Errors());
  app.use(traceAccessLog('lms-internal'));
  app.use((_req: Request, res: Response, next: () => void) => {
    res.setHeader('Cache-Control', 'no-store');
    res.setHeader('X-Content-Type-Options', 'nosniff');
    next();
  });
  app.enableShutdownHooks();
  await app.listen(
    Number(process.env.LMS_INTERNAL_PORT ?? 4031),
    process.env.LMS_INTERNAL_HOST ?? '127.0.0.1',
  );
}
main().catch(() => {
  console.error('LMS internal startup failed; check private configuration');
  process.exitCode = 1;
});
