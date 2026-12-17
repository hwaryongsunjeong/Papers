import {
  Body,
  Controller,
  Get,
  Header,
  HttpCode,
  Param,
  Post,
  Query,
  Req,
} from '@nestjs/common';
import type { Request } from 'express';
import { z } from 'zod';
import { parse } from '@papers/server';
import {
  createParentMailSchema,
  cancelParentMailSchema,
  parentMailsQuerySchema,
  documentFeedQuerySchema,
} from '@papers/schemas';
import { ParentMail } from './service.js';
@Controller('v2')
export class ParentMailController {
  constructor(private readonly mail: ParentMail) {}
  @Get('documents/:id/parent-mails/preview')
  @Header('Cache-Control', 'private, no-store')
  preview(@Req() req: Request, @Param('id') id: string) {
    return this.mail.preview(req, parse(z.uuid(), id));
  }
  @Post('documents/:id/parent-mails')
  @HttpCode(202)
  @Header('Cache-Control', 'private, no-store')
  create(@Req() req: Request, @Param('id') id: string, @Body() body: unknown) {
    return this.mail.create(
      req,
      parse(z.uuid(), id),
      parse(createParentMailSchema, body),
    );
  }
  @Get('documents/:id/parent-mails')
  @Header('Cache-Control', 'private, no-store')
  list(@Req() req: Request, @Param('id') id: string, @Query() query: unknown) {
    return this.mail.list(
      req,
      parse(z.uuid(), id),
      parse(parentMailsQuerySchema, query),
    );
  }
  @Get('parent-mails/:id')
  @Header('Cache-Control', 'private, no-store')
  get(@Req() req: Request, @Param('id') id: string) {
    return this.mail.get(req, parse(z.uuid(), id));
  }
  @Post('parent-mails/:id/cancel')
  @HttpCode(200)
  @Header('Cache-Control', 'private, no-store')
  cancel(@Req() req: Request, @Param('id') id: string, @Body() body: unknown) {
    return this.mail.cancel(
      req,
      parse(z.uuid(), id),
      parse(cancelParentMailSchema, body),
    );
  }
  @Get('parent-mails/:id/history')
  @Header('Cache-Control', 'private, no-store')
  history(
    @Req() req: Request,
    @Param('id') id: string,
    @Query() query: unknown,
  ) {
    return this.mail.history(
      req,
      parse(z.uuid(), id),
      parse(documentFeedQuerySchema, query),
    );
  }
}
