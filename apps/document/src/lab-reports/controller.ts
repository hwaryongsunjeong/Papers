import {
  Controller,
  Get,
  Post,
  Req,
  Param,
  HttpCode,
  Body,
} from '@nestjs/common';
import type { Request } from 'express';
import { z } from 'zod';
import { parse } from '@papers/server';
import { labReportStatusesRequestSchema } from '@papers/schemas';
import { authorizeInternal } from '../internal/access.js';
import { LabReports } from './service.js';
@Controller('v2/lab-reports')
export class LabReportController {
  constructor(private readonly reports: LabReports) {}
  @Get(':id') status(@Req() req: Request, @Param('id') id: string) {
    return this.reports.status(req, parse(z.uuid(), id));
  }
  @Post(':id/cancel') @HttpCode(200) cancel(
    @Req() req: Request,
    @Param('id') id: string,
  ) {
    return this.reports.cancel(req, parse(z.uuid(), id));
  }
}
@Controller('internal/v2/lab-reports')
export class InternalLabReportController {
  constructor(private readonly reports: LabReports) {}
  @Post('status') @HttpCode(200) status(
    @Req() req: Request,
    @Body() body: unknown,
  ) {
    authorizeInternal(req, 'ailab');
    return this.reports.statuses(
      parse(labReportStatusesRequestSchema, body).request_ids,
    );
  }
}
