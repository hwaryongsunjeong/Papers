import {
  Body,
  Delete,
  Put,
  HttpCode,
  Controller,
  Get,
  Param,
  Patch,
  Post,
  Query,
  Req,
  Module,
  HttpException,
  Catch,
  type ArgumentsHost,
} from '@nestjs/common';
import type { Request, Response } from 'express';
import { randomUUID } from 'node:crypto';
import { z } from 'zod';
import {
  createDocumentRequestSchema,
  updateDocumentRequestSchema,
  documentsQuerySchema,
  documentTransitionRequestSchema,
  rejectDocumentRequestSchema,
  documentFeedQuerySchema,
  notificationsQuerySchema,
  documentRecordIdSchema,
  createDocumentCommentRequestSchema,
  updateDocumentCommentRequestSchema,
} from '@papers/schemas';
import { Errors } from '@papers/server';
import { DocumentsV2 } from './documents.js';
import { DocumentCommentsV2 } from './comments.js';
import { DocumentFeedsV2 } from './feeds.js';
import { IdentityV2 } from './identity.js';
function input<T>(schema: z.ZodType<T>, value: unknown): T {
  const result = schema.safeParse(value);
  if (result.success) return result.data;
  throw new HttpException(
    {
      code: 'INVALID_INPUT',
      message: '입력값을 확인해 주세요.',
      field_errors: result.error.flatten().fieldErrors,
    },
    400,
  );
}
@Catch()
export class DocumentErrors extends Errors {
  override catch(error: unknown, host: ArgumentsHost) {
    const res = host.switchToHttp().getResponse<Response>();
    const send = res.json.bind(res);
    res.json = (body: Record<string, unknown>) =>
      send({ ...body, trace_id: randomUUID() });
    super.catch(error, host);
  }
}
@Controller('v2/documents')
class DocumentsController {
  constructor(
    private readonly documents: DocumentsV2,
    private readonly feeds: DocumentFeedsV2,
    private readonly commentsService: DocumentCommentsV2,
  ) {}
  @Get() list(@Req() req: Request, @Query() query: unknown) {
    return this.documents.list(req, input(documentsQuerySchema, query));
  }
  @Get(':id') get(@Req() req: Request, @Param('id') id: string) {
    return this.documents.get(req, input(z.uuid(), id));
  }
  @Get(':id/history') history(
    @Req() req: Request,
    @Param('id') id: string,
    @Query() query: unknown,
  ) {
    return this.feeds.documentFeed(
      req,
      input(z.uuid(), id),
      'history',
      input(documentFeedQuerySchema, query),
    );
  }
  @Get(':id/comments') comments(
    @Req() req: Request,
    @Param('id') id: string,
    @Query() query: unknown,
  ) {
    return this.feeds.documentFeed(
      req,
      input(z.uuid(), id),
      'comments',
      input(documentFeedQuerySchema, query),
    );
  }
  @Delete(':id') @HttpCode(204) remove(
    @Req() req: Request,
    @Param('id') id: string,
  ) {
    return this.documents.remove(req, input(z.uuid(), id));
  }
  @Put(':id/star') @HttpCode(204) star(
    @Req() req: Request,
    @Param('id') id: string,
  ) {
    return this.documents.star(req, input(z.uuid(), id), true);
  }
  @Delete(':id/star') @HttpCode(204) unstar(
    @Req() req: Request,
    @Param('id') id: string,
  ) {
    return this.documents.star(req, input(z.uuid(), id), false);
  }
  @Post(':id/comments') createComment(
    @Req() req: Request,
    @Param('id') id: string,
    @Body() body: unknown,
  ) {
    return this.commentsService.create(
      req,
      input(z.uuid(), id),
      input(createDocumentCommentRequestSchema, body),
    );
  }
  @Post() create(@Req() req: Request, @Body() body: unknown) {
    return this.documents.create(req, input(createDocumentRequestSchema, body));
  }
  @Post(':id/request-review')
  @HttpCode(200)
  requestReview(
    @Req() req: Request,
    @Param('id') id: string,
    @Body() body: unknown,
  ) {
    return this.documents.transition(
      req,
      input(z.uuid(), id),
      'request_review',
      input(documentTransitionRequestSchema, body),
    );
  }
  @Post(':id/approve')
  @HttpCode(200)
  approve(@Req() req: Request, @Param('id') id: string, @Body() body: unknown) {
    return this.documents.transition(
      req,
      input(z.uuid(), id),
      'approve',
      input(documentTransitionRequestSchema, body),
    );
  }
  @Post(':id/reject')
  @HttpCode(200)
  reject(@Req() req: Request, @Param('id') id: string, @Body() body: unknown) {
    return this.documents.transition(
      req,
      input(z.uuid(), id),
      'reject',
      input(rejectDocumentRequestSchema, body),
    );
  }
  @Patch(':id') update(
    @Req() req: Request,
    @Param('id') id: string,
    @Body() body: unknown,
  ) {
    return this.documents.update(
      req,
      input(z.uuid(), id),
      input(updateDocumentRequestSchema, body),
    );
  }
}
@Controller('v2/comments')
class CommentsController {
  constructor(private readonly comments: DocumentCommentsV2) {}
  @Patch(':id') update(
    @Req() req: Request,
    @Param('id') id: string,
    @Body() body: unknown,
  ) {
    return this.comments.change(
      req,
      input(documentRecordIdSchema, id),
      input(updateDocumentCommentRequestSchema, body).text,
    );
  }
  @Delete(':id') @HttpCode(204) remove(
    @Req() req: Request,
    @Param('id') id: string,
  ) {
    return this.comments.change(req, input(documentRecordIdSchema, id));
  }
}
@Controller('v2/notifications')
class NotificationsController {
  constructor(private readonly feeds: DocumentFeedsV2) {}
  @Get() list(@Req() req: Request, @Query() query: unknown) {
    return this.feeds.notifications(
      req,
      input(notificationsQuerySchema, query),
    );
  }
  @Post('read-all') @HttpCode(204) readAll(@Req() req: Request) {
    return this.feeds.markRead(req);
  }
  @Post(':id/read') @HttpCode(204) read(
    @Req() req: Request,
    @Param('id') id: string,
  ) {
    return this.feeds.markRead(req, input(documentRecordIdSchema, id));
  }
}
@Module({
  controllers: [
    DocumentsController,
    NotificationsController,
    CommentsController,
  ],
  providers: [IdentityV2, DocumentsV2, DocumentFeedsV2, DocumentCommentsV2],
})
export class DocumentV2Module {}
