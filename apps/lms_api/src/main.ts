import 'reflect-metadata';
import { randomUUID } from 'node:crypto';
import {
  Body,
  Post,
  Put,
  Res,
  HttpCode,
  Req,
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
import {
  fail,
  initTracing,
  parse,
  safeDiagnosticCode,
  traceAccessLog,
} from '@papers/server';
import {
  lmsIdSchema,
  lmsReviewWriteSchema,
  lmsReviewQuerySchema,
  lmsConsentChangeSchema,
  lmsTrackQuerySchema,
  lmsEventSchema,
  lmsQuizSubmitSchema,
} from '@papers/schemas';
import type { Request, Response } from 'express';
import { Reviews } from './reviews.js';
import { Catalog } from './catalog.js';
import { Learners } from './learners.js';
import { Learning } from './learning.js';
function writeOrigin(req: Request) {
  if (
    req.get('origin') !==
    (process.env.LMS_WEB_ORIGIN ?? 'http://localhost:3001')
  )
    fail(403, 'ORIGIN_REJECTED', '허용되지 않은 요청입니다.');
}

@Catch()
class CatalogErrors implements ExceptionFilter {
  catch(error: unknown, host: ArgumentsHost) {
    if (!(error instanceof HttpException)) {
      const code =
        typeof error === 'object' && error !== null && 'code' in error
          ? error.code
          : undefined;
      const errno =
        typeof error === 'object' &&
        error !== null &&
        'errno' in error &&
        typeof error.errno === 'number'
          ? error.errno
          : undefined;
      console.error(
        'LMS request failed',
        safeDiagnosticCode(code),
        errno ?? '',
      );
    }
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
    private readonly reviews: Reviews,
    private readonly learning: Learning,
    private readonly catalog: Catalog,
    private readonly learners: Learners,
  ) {}
  @Get('v1/tracks/:id/reviews') reviewList(
    @Param('id') id: string,
    @Query() query: unknown,
  ) {
    return this.reviews.list(
      parse(lmsIdSchema, id),
      parse(lmsReviewQuerySchema, query),
    );
  }
  @Get('v1/learners/:user/reviews/:track') ownReview(
    @Param('user') user: string,
    @Param('track') track: string,
  ) {
    return this.reviews.own(
      parse(lmsIdSchema, user),
      parse(lmsIdSchema, track),
    );
  }
  @Put('v1/learners/:user/reviews/:track') async saveReview(
    @Param('user') user: string,
    @Param('track') track: string,
    @Req() req: Request,
    @Body() body: unknown,
    @Res({ passthrough: true }) res: Response,
  ) {
    writeOrigin(req);
    const result = await this.reviews.save(
      parse(lmsIdSchema, user),
      parse(lmsIdSchema, track),
      parse(lmsReviewWriteSchema, body),
    );
    res.status(result.created ? 201 : 200);
    return result.review;
  }
  @Get('v1/contents/:id') content(@Param('id') id: string) {
    return this.learning.detail(parse(lmsIdSchema, id));
  }
  @Get('v1/learners/:user/contents/:id/progress') progress(
    @Param('user') user: string,
    @Param('id') id: string,
  ) {
    return this.learning.progress(
      parse(lmsIdSchema, user),
      parse(lmsIdSchema, id),
    );
  }
  @Post('v1/learners/:user/events') @HttpCode(200) event(
    @Param('user') user: string,
    @Req() req: Request,
    @Body() body: unknown,
  ) {
    writeOrigin(req);
    const input = parse(lmsEventSchema, body);
    if (input.user_id !== parse(lmsIdSchema, user))
      fail(400, 'LEARNER_MISMATCH', '학습자가 일치하지 않습니다.');
    return this.learning.record(input);
  }
  @Post('v1/learners/:user/quiz-submissions') @HttpCode(200) submit(
    @Param('user') user: string,
    @Req() req: Request,
    @Body() body: unknown,
  ) {
    writeOrigin(req);
    const input = parse(lmsQuizSubmitSchema, body);
    if (input.user_id !== parse(lmsIdSchema, user))
      fail(400, 'LEARNER_MISMATCH', '학습자가 일치하지 않습니다.');
    return this.learning.record(input);
  }
  @Post('v1/learners/:id/consent') @HttpCode(200) consent(
    @Param('id') id: string,
    @Req() req: Request,
    @Body() body: unknown,
  ) {
    writeOrigin(req);
    return this.learners.changeConsent(
      parse(lmsIdSchema, id),
      parse(lmsConsentChangeSchema, body),
    );
  }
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
@Module({
  controllers: [CatalogController],
  providers: [Catalog, Learners, Learning, Reviews],
})
class AppModule {}
async function main() {
  initTracing('lms-api');
  const app = await NestFactory.create(AppModule, {
    logger: ['error', 'warn'],
  });
  app.useGlobalFilters(new CatalogErrors());
  app.enableCors({
    origin: process.env.LMS_WEB_ORIGIN ?? 'http://localhost:3001',
    methods: ['GET', 'POST', 'PUT', 'OPTIONS'],
  });
  app.use(traceAccessLog('lms-api'));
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
