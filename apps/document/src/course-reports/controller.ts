import {
  Controller,
  Get,
  Put,
  Post,
  Param,
  Body,
  Req,
  Res,
} from '@nestjs/common';
import type { Request, Response } from 'express';
import { z } from 'zod';
import { parse } from '@papers/server';
import { courseReportDraftRequestSchema } from '@papers/schemas';
import { CourseReports } from './service.js';
@Controller('v2/course-report-drafts')
export class CourseReportController {
  constructor(private readonly service: CourseReports) {}
  @Put() async open(
    @Req() req: Request,
    @Body() body: unknown,
    @Res({ passthrough: true }) res: Response,
  ) {
    const result = await this.service.open(
      req,
      parse(courseReportDraftRequestSchema, body),
    );
    res.status(result.status);
    return result.draft;
  }
  @Get(':id') status(@Req() req: Request, @Param('id') id: string) {
    return this.service.status(req, parse(z.uuid(), id));
  }
  @Post(':id/document') async confirm(
    @Req() req: Request,
    @Param('id') id: string,
    @Res({ passthrough: true }) res: Response,
  ) {
    const result = await this.service.confirm(req, parse(z.uuid(), id));
    res.status(result.status);
    return result.document;
  }
}
