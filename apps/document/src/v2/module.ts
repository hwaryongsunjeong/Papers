import { RetiredUsersSync } from './retired-users.js';
import { AutomaticReportsController } from '../reports/automatic.js';
import { AutomaticReportWorker } from '../reports/worker.js';
import { LabReportController } from '../lab-reports/controller.js';
import { LabReports } from '../lab-reports/service.js';
import { CourseReportWorker } from '../course-reports/queue.js';
import { CourseReports } from '../course-reports/service.js';
import { CourseSentenceGenerator } from '../course-reports/generator.js';
import { CourseReportController } from '../course-reports/controller.js';
import {
  CourseQueries,
  CourseAnalyticsController,
} from '../course-analytics/query.js';
import { ParentMailController } from '../parent-mail/controller.js';
import { ParentMail } from '../parent-mail/service.js';
import { DocumentExportsController } from '../exports/controller.js';
import { DocumentExports } from '../exports/service.js';
import { ExportStorage } from '../exports/storage.js';
import { ImprovementsController } from '../improvements/controller.js';
import { CourseImprovements } from '../improvements/service.js';
import { WorkNotesController, WorkNotesV2 } from './work-notes.js';
import { CalendarController } from '../calendar/controller.js';
import { Calendars } from '../calendar/service.js';
import { DocumentHome } from './home.js';
import { LearningReports } from '../reports/service.js';
import {
  importDocumentRequestSchema,
  extractDocumentFile,
  generateLearningReportRequestSchema,
} from '@papers/schemas';
import { LearningQueries } from '../dashboard/query.js';
import {
  learningDashboardQuerySchema,
  learningLogsQuerySchema,
} from '@papers/schemas';
import { LibraryV2 } from './library.js';
import {
  createLibraryItemSchema,
  updateLibraryItemSchema,
  libraryQuerySchema,
  libraryUseSchema,
  libraryRecentQuerySchema,
} from '@papers/schemas';
import {
  Body,
  Delete,
  Put,
  Header,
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
import { previewUploadedFile } from './upload-report.js';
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
export class DocumentsController {
  constructor(
    private readonly identity: IdentityV2,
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
  @Post('import/preview')
  @HttpCode(200)
  @Header('Cache-Control', 'no-store')
  previewImport(@Req() req: Request, @Body() body: unknown) {
    return previewUploadedFile(
      this.identity,
      req,
      input(importDocumentRequestSchema, body),
    );
  }
  @Post('import')
  importFile(@Req() req: Request, @Body() body: unknown) {
    const file = input(importDocumentRequestSchema, body);
    let extracted: ReturnType<typeof extractDocumentFile>;
    try {
      extracted = extractDocumentFile(file);
    } catch {
      throw new HttpException(
        {
          code: 'INVALID_INPUT',
          message: 'UTF-8 텍스트 파일의 크기와 내용을 확인해 주세요.',
        },
        400,
      );
    }
    return this.documents.create(req, {
      title: file.title,
      body: extracted.body,
    });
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
@Controller('v2/library-items')
class LibraryController {
  constructor(private readonly library: LibraryV2) {}
  @Get() list(@Req() req: Request, @Query() query: unknown) {
    return this.library.list(req, input(libraryQuerySchema, query));
  }
  @Get(':id') get(@Req() req: Request, @Param('id') id: string) {
    return this.library.get(req, input(documentRecordIdSchema, id));
  }
  @Post() create(@Req() req: Request, @Body() body: unknown) {
    return this.library.save(req, input(createLibraryItemSchema, body));
  }
  @Patch(':id') update(
    @Req() req: Request,
    @Param('id') id: string,
    @Body() body: unknown,
  ) {
    return this.library.save(
      req,
      input(updateLibraryItemSchema, body),
      input(documentRecordIdSchema, id),
    );
  }
  @Delete(':id') @HttpCode(204) remove(
    @Req() req: Request,
    @Param('id') id: string,
  ) {
    return this.library.action(
      req,
      input(documentRecordIdSchema, id),
      'delete',
    );
  }
  @Put(':id/favorite') @HttpCode(204) favorite(
    @Req() req: Request,
    @Param('id') id: string,
  ) {
    return this.library.action(
      req,
      input(documentRecordIdSchema, id),
      'favorite',
    );
  }
  @Delete(':id/favorite') @HttpCode(204) unfavorite(
    @Req() req: Request,
    @Param('id') id: string,
  ) {
    return this.library.action(
      req,
      input(documentRecordIdSchema, id),
      'unfavorite',
    );
  }
  @Post(':id/uses') @HttpCode(204) use(
    @Req() req: Request,
    @Param('id') id: string,
    @Body() body: unknown,
  ) {
    return this.library.action(
      req,
      input(documentRecordIdSchema, id),
      'use',
      input(libraryUseSchema, body).department_key,
    );
  }
}
@Controller('v2/me/library/recent')
class LibraryRecentController {
  constructor(private readonly library: LibraryV2) {}
  @Get() list(@Req() req: Request, @Query() query: unknown) {
    return this.library.recent(req, input(libraryRecentQuerySchema, query));
  }
}
@Controller('v2/dashboards/learning')
export class LearningDashboardController {
  constructor(private readonly learning: LearningQueries) {}
  @Get() dashboard(@Req() req: Request, @Query() query: unknown) {
    return this.learning.dashboard(
      req,
      input(learningDashboardQuerySchema, query),
    );
  }
  @Get('logs') logs(@Req() req: Request, @Query() query: unknown) {
    return this.learning.logs(req, input(learningLogsQuerySchema, query));
  }
}
@Controller('v2/reports/learning')
export class LearningReportsController {
  constructor(private readonly reports: LearningReports) {}
  @Post() generate(@Req() req: Request, @Body() body: unknown) {
    return this.reports.generate(
      req,
      input(generateLearningReportRequestSchema, body),
    );
  }
}
@Module({
  controllers: [
    LabReportController,
    CourseReportController,
    CourseAnalyticsController,
    ParentMailController,
    DocumentExportsController,
    ImprovementsController,
    WorkNotesController,
    CalendarController,
    LearningReportsController,
    AutomaticReportsController,
    LearningDashboardController,
    LibraryController,
    LibraryRecentController,
    DocumentsController,
    NotificationsController,
    CommentsController,
  ],
  providers: [
    RetiredUsersSync,
    LabReports,
    CourseReports,
    CourseSentenceGenerator,
    CourseReportWorker,
    AutomaticReportWorker,
    CourseQueries,
    ParentMail,
    DocumentExports,
    ExportStorage,
    CourseImprovements,
    WorkNotesV2,
    Calendars,
    DocumentHome,
    LearningReports,
    LearningQueries,
    LibraryV2,
    IdentityV2,
    DocumentsV2,
    DocumentFeedsV2,
    DocumentCommentsV2,
  ],
})
export class DocumentV2Module {}
