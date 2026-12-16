import {
  Controller,
  Get,
  Post,
  Patch,
  Delete,
  HttpCode,
  Req,
  Param,
  Body,
  Query,
} from '@nestjs/common';
import type { Request } from 'express';
import { z } from 'zod';
import { parse } from '@papers/server';
import {
  lmsIdSchema,
  createImprovementSchema,
  updateImprovementSchema,
  deleteImprovementSchema,
  improvementsQuerySchema,
  improvementCoursesQuerySchema,
} from '@papers/schemas';
import { CourseImprovements } from './service.js';
@Controller('v2/learning/courses')
export class ImprovementsController {
  constructor(private readonly service: CourseImprovements) {}
  @Get() courses(@Req() r: Request, @Query() q: unknown) {
    return this.service.courses(r, parse(improvementCoursesQuerySchema, q));
  }
  @Get(':track') detail(@Req() r: Request, @Param('track') track: string) {
    return this.service.detail(r, parse(lmsIdSchema, track));
  }
  @Get(':track/improvements') list(
    @Req() r: Request,
    @Param('track') track: string,
    @Query() q: unknown,
  ) {
    return this.service.list(
      r,
      parse(lmsIdSchema, track),
      parse(improvementsQuerySchema, q),
    );
  }
  @Post(':track/improvements') create(
    @Req() r: Request,
    @Param('track') track: string,
    @Body() b: unknown,
  ) {
    return this.service.create(
      r,
      parse(lmsIdSchema, track),
      parse(createImprovementSchema, b),
    );
  }
  @Patch(':track/improvements/:id') update(
    @Req() r: Request,
    @Param('track') track: string,
    @Param('id') id: string,
    @Body() b: unknown,
  ) {
    const input = parse(updateImprovementSchema, b);
    return this.service.change(
      r,
      parse(lmsIdSchema, track),
      parse(z.uuid(), id),
      input.version,
      input,
    );
  }
  @Delete(':track/improvements/:id') @HttpCode(204) remove(
    @Req() r: Request,
    @Param('track') track: string,
    @Param('id') id: string,
    @Body() b: unknown,
  ) {
    return this.service.change(
      r,
      parse(lmsIdSchema, track),
      parse(z.uuid(), id),
      parse(deleteImprovementSchema, b).version,
    );
  }
}
