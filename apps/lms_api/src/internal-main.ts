import 'reflect-metadata';
import { randomUUID } from 'node:crypto';
import {
  Controller,
  Get,
  Param,
  Req,
  Module,
  Catch,
  HttpException,
  type ExceptionFilter,
  type ArgumentsHost,
} from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import { equal, fail, parse } from '@papers/server';
import { lmsIdSchema } from '@papers/schemas';
import type { Request, Response } from 'express';
import { Learners } from './learners.js';
function token() {
  const key = process.env.LMS_DOCUMENT_TOKEN;
  if (!key || key.length < 32) throw new Error('Internal credential required');
  return key;
}
@Controller('internal/v1/learners')
class ConsentController {
  constructor(private readonly learners: Learners) {}
  @Get(':id/consent') read(@Param('id') id: string, @Req() req: Request) {
    const header = req.get('authorization') ?? '';
    if (!equal(header.startsWith('Bearer ') ? header.slice(7) : '', token()))
      fail(401, 'INTERNAL_UNAUTHORIZED', '내부 호출 인증이 필요합니다.');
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
              message: '동의 정보를 확인할 수 없습니다.',
            }),
        trace_id: randomUUID(),
      });
  }
}
@Module({ controllers: [ConsentController], providers: [Learners] })
class InternalModule {}
async function main() {
  token();
  const app = await NestFactory.create(InternalModule, {
    logger: ['error', 'warn'],
  });
  app.useGlobalFilters(new Errors());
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
