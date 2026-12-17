import {
  Injectable,
  Controller,
  Get,
  Put,
  Delete,
  HttpCode,
  Req,
  Param,
  Body,
} from '@nestjs/common';
import type { Request } from 'express';
import { rows, write, parse, fail } from '@papers/server';
import {
  workNoteChecklistIds,
  workNoteChecklistSchema,
  workNoteSlugSchema,
  workNoteItemParamsSchema,
  setWorkNoteCheckSchema,
  type WorkNoteSlug,
} from '@papers/schemas';
import { IdentityV2 } from './identity.js';
import { DocumentsV2 } from './documents.js';

@Injectable()
export class WorkNotesV2 {
  constructor(
    private readonly identity: IdentityV2,
    private readonly documents: DocumentsV2,
  ) {}
  private async user(req: Request) {
    const user = await this.identity.session(req);
    if (!user.is_active) fail(403, 'ACCOUNT_INACTIVE', '비활성 계정입니다.');
    return user;
  }
  async get(req: Request, slug: WorkNoteSlug) {
    const user = await this.user(req);
    const found = await rows<{ item_id: string }>(
      this.documents.db,
      'SELECT item_id FROM work_note_check WHERE user_id=? AND note_slug=?',
      [user.id, slug],
    );
    const checked = new Set(found.map((r) => r.item_id));
    return workNoteChecklistSchema.parse({
      slug,
      checked_item_ids: workNoteChecklistIds[slug].filter((id) =>
        checked.has(id),
      ),
    });
  }
  async set(req: Request, slug: WorkNoteSlug, item: string, checked: boolean) {
    const user = await this.user(req);
    // Each explicit item value is idempotent; independent tabs cannot replace other items.
    await write(
      this.documents.db,
      checked
        ? 'INSERT INTO work_note_check(user_id,note_slug,item_id) VALUES(?,?,?) ON DUPLICATE KEY UPDATE item_id=VALUES(item_id)'
        : 'DELETE FROM work_note_check WHERE user_id=? AND note_slug=? AND item_id=?',
      [user.id, slug, item],
    );
  }
  async reset(req: Request, slug: WorkNoteSlug) {
    const user = await this.user(req);
    await write(
      this.documents.db,
      'DELETE FROM work_note_check WHERE user_id=? AND note_slug=?',
      [user.id, slug],
    );
  }
}
@Controller('v2/me/work-notes')
export class WorkNotesController {
  constructor(private readonly notes: WorkNotesV2) {}
  @Get(':slug/checklist') get(
    @Req() req: Request,
    @Param('slug') slug: string,
  ) {
    return this.notes.get(req, parse(workNoteSlugSchema, slug));
  }
  @Put(':slug/checklist/:item_id') @HttpCode(204) set(
    @Req() req: Request,
    @Param() params: unknown,
    @Body() body: unknown,
  ) {
    const { slug, item_id } = parse(workNoteItemParamsSchema, params);
    return this.notes.set(
      req,
      slug,
      item_id,
      parse(setWorkNoteCheckSchema, body).checked,
    );
  }
  @Delete(':slug/checklist') @HttpCode(204) reset(
    @Req() req: Request,
    @Param('slug') slug: string,
  ) {
    return this.notes.reset(req, parse(workNoteSlugSchema, slug));
  }
}
