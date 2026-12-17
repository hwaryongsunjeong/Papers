import {
  Controller,
  Get,
  Post,
  Req,
  Body,
  Param,
  HttpCode,
  Header,
} from '@nestjs/common';
import type { Request } from 'express';
import { parse } from '@papers/server';
import { z } from 'zod';
import { createDocumentExportSchema } from '@papers/schemas';
import { DocumentExports } from './service.js';
@Controller('v2')
export class DocumentExportsController {
  constructor(private readonly exports: DocumentExports) {}
  @Post('documents/:id/exports')
  @HttpCode(202)
  @Header('Cache-Control', 'private, no-store')
  create(@Req() req: Request, @Param('id') id: string, @Body() body: unknown) {
    return this.exports.create(
      req,
      parse(z.uuid(), id),
      parse(createDocumentExportSchema, body),
    );
  }
  @Get('exports/:id')
  @Header('Cache-Control', 'private, no-store')
  get(@Req() req: Request, @Param('id') id: string) {
    return this.exports.get(req, parse(z.uuid(), id));
  }
  @Get('exports/:id/download')
  @Header('Cache-Control', 'private, no-store')
  download(@Req() req: Request, @Param('id') id: string) {
    return this.exports.download(req, parse(z.uuid(), id));
  }
}
