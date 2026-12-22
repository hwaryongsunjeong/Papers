import 'reflect-metadata';
import { InternalLabReportController } from './lab-reports/controller.js';
import { LabReports } from './lab-reports/service.js';
import {
  Module,
  HttpCode,
  Controller,
  Get,
  Post,
  Req,
  Param,
  Query,
  Body,
} from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import type { NestExpressApplication } from '@nestjs/platform-express';
import type { Request, Response } from 'express';
import { z } from 'zod';
import { initTracing, parse, traceAccessLog } from '@papers/server';
import {
  indexDocumentsQuerySchema,
  readableDocumentsRequestSchema,
  omokiAccessRequestSchema,
} from '@papers/schemas';
import { DocumentErrors } from './v2/module.js';
import { IdentityV2 } from './v2/identity.js';
import { InternalDocuments } from './internal/documents.js';
import { authorizeInternal, internalKey } from './internal/access.js';
@Controller()
class InternalController {
  constructor(private readonly documents: InternalDocuments) {}
  @Get('health') health(@Req() req: Request) {
    authorizeInternal(req, 'indexer');
    return this.documents.health();
  }
  @Get('internal/v2/documents') list(
    @Req() req: Request,
    @Query() query: unknown,
  ) {
    authorizeInternal(req, 'indexer');
    return this.documents.list(parse(indexDocumentsQuerySchema, query));
  }
  @Get('internal/v2/documents/:id/index-content') content(
    @Req() req: Request,
    @Param('id') id: string,
  ) {
    authorizeInternal(req, 'indexer');
    return this.documents.content(parse(z.uuid(), id));
  }
  @Post('internal/v2/documents/readable')
  @HttpCode(200)
  readable(@Req() req: Request, @Body() body: unknown) {
    authorizeInternal(req, 'rag');
    const input = parse(readableDocumentsRequestSchema, body);
    return this.documents.readable(input.user, input.document_ids);
  }
  // Compatibility adapter for the current Omoki DocumentClient, on this internal listener only.
  @Post('document/access/check-many')
  @HttpCode(200)
  check(@Req() req: Request, @Body() body: unknown) {
    authorizeInternal(req, 'rag');
    const input = parse(omokiAccessRequestSchema, body);
    return this.documents.checkMany(input.auth.user_id, input.document_ids);
  }
  @Post('document/content/by-titles')
  @HttpCode(200)
  contentByTitles(@Req() req: Request, @Body() body: unknown) {
    authorizeInternal(req, 'rag');
    const input = parse(
      z.strictObject({
        auth: z.strictObject({
          request_id: z.string().min(1),
          user_id: z.uuid(),
        }),
        titles: z.array(z.string().min(1).max(200)).min(1).max(2),
      }),
      body,
    );
    return this.documents.contentByTitles(input.auth.user_id, input.titles);
  }
}
@Module({
  controllers: [InternalController, InternalLabReportController],
  providers: [InternalDocuments, IdentityV2, LabReports],
})
class InternalModule {}
async function main() {
  initTracing('document-internal');
  if (internalKey('indexer') === internalKey('rag'))
    throw new Error('Internal roles require distinct credentials');
  const app = await NestFactory.create<NestExpressApplication>(InternalModule, {
    logger: ['error', 'warn'],
    bodyParser: false,
  });
  app.useBodyParser('json', { limit: '64kb' });
  app.useGlobalFilters(new DocumentErrors());
  app.use(traceAccessLog('document-internal'));
  app.use((_req: unknown, res: Response, next: () => void) => {
    res.setHeader('Cache-Control', 'no-store');
    res.setHeader('X-Content-Type-Options', 'nosniff');
    next();
  });
  app.enableShutdownHooks();
  await app.listen(
    Number(process.env.DOCUMENT_INTERNAL_PORT ?? 4021),
    process.env.DOCUMENT_INTERNAL_HOST ?? '127.0.0.1',
  );
}
main().catch(() => {
  console.error(
    'Document internal startup failed; check private runtime configuration.',
  );
  process.exitCode = 1;
});
