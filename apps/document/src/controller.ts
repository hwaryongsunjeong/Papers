import {
  Controller,
  Get,
  Post,
  Patch,
  Delete,
  Param,
  Req,
  Body,
} from '@nestjs/common';
import type { Request } from 'express';
import { Documents } from './documents.js';
import { Catalog } from './catalog.js';
@Controller('v1/spaces/:spaceId')
export class DocumentController {
  constructor(
    private readonly docs: Documents,
    private readonly catalog: Catalog,
  ) {}
  @Get(':kind') list(
    @Req() req: Request,
    @Param('spaceId') space: string,
    @Param('kind') kind: string,
  ) {
    return kind === 'documents'
      ? this.docs.list(req, space)
      : this.catalog.list(req, space, kind);
  }
  @Post(':kind') create(
    @Req() req: Request,
    @Param('spaceId') space: string,
    @Param('kind') kind: string,
    @Body() body: unknown,
  ) {
    return kind === 'documents'
      ? this.docs.create(req, space, body)
      : this.catalog.create(req, space, kind, body);
  }
  @Get(':kind/:id') read(
    @Req() req: Request,
    @Param('spaceId') space: string,
    @Param('kind') kind: string,
    @Param('id') id: string,
  ) {
    return kind === 'documents'
      ? this.docs.read(req, space, id)
      : this.catalog.read(req, space, kind, id);
  }
  @Patch(':kind/:id') patch(
    @Req() req: Request,
    @Param('spaceId') space: string,
    @Param('kind') kind: string,
    @Param('id') id: string,
    @Body() body: unknown,
  ) {
    return kind === 'documents'
      ? this.docs.patch(req, space, id, body)
      : this.catalog.patch(req, space, kind, id, body);
  }
  @Delete(':kind/:id') remove(
    @Req() req: Request,
    @Param('spaceId') space: string,
    @Param('kind') kind: string,
    @Param('id') id: string,
    @Body() body: unknown,
  ) {
    return kind === 'documents'
      ? this.docs.remove(req, space, id, body)
      : this.catalog.remove(req, space, kind, id, body);
  }
  @Post('documents/:id/review-request') request(
    @Req() req: Request,
    @Param('spaceId') space: string,
    @Param('id') id: string,
    @Body() body: unknown,
  ) {
    return this.docs.transition(req, space, id, 'review-request', body);
  }
  @Post('documents/:id/approve') approve(
    @Req() req: Request,
    @Param('spaceId') space: string,
    @Param('id') id: string,
    @Body() body: unknown,
  ) {
    return this.docs.transition(req, space, id, 'approve', body);
  }
  @Post('documents/:id/reject') reject(
    @Req() req: Request,
    @Param('spaceId') space: string,
    @Param('id') id: string,
    @Body() body: unknown,
  ) {
    return this.docs.transition(req, space, id, 'reject', body);
  }
  @Get('documents/:id/comments') comments(
    @Req() req: Request,
    @Param('spaceId') space: string,
    @Param('id') id: string,
  ) {
    return this.docs.comments(req, space, id);
  }
  @Post('documents/:id/comments') comment(
    @Req() req: Request,
    @Param('spaceId') space: string,
    @Param('id') id: string,
    @Body() body: unknown,
  ) {
    return this.docs.comment(req, space, id, body);
  }
  @Get('documents/:id/history') history(
    @Req() req: Request,
    @Param('spaceId') space: string,
    @Param('id') id: string,
  ) {
    return this.docs.history(req, space, id);
  }
}
