import { Injectable, HttpException } from '@nestjs/common';
import type { Request } from 'express';
import { randomUUID } from 'node:crypto';
import { rows, write, transaction, fail, type Sql } from '@papers/server';
import {
  calendarSchema,
  calendarsResponseSchema,
  calendarEventsResponseSchema,
  facilitiesResponseSchema,
  calendarFavoritesResponseSchema,
  createCalendarEventSchema,
  type IdentityUser,
  type CreateCalendar,
  type UpdateCalendar,
  type CreateCalendarEvent,
  type UpdateCalendarEvent,
  type CalendarEventsQuery,
} from '@papers/schemas';
import { DocumentsV2, canRead } from '../v2/documents.js';
import { IdentityV2 } from '../v2/identity.js';
import { isoTime, sqlTime } from '../dashboard/period.js';
import {
  visibleCalendar,
  managesCalendar,
  managesEvent,
  occurrences,
  overlaps,
  type CalendarAccess,
} from './rules.js';
type CalendarRow = CalendarAccess & {
  id: string;
  name: string;
  color: string;
  owner_name: string;
  builtin_key: string | null;
};
type EventRow = {
  id: string;
  calendar_id: string;
  title: string;
  start_at: string;
  end_at: string;
  all_day: number;
  kind: string;
  document_id: string | null;
  description: string | null;
  location: string | null;
  meeting_url: string | null;
  facility_id: string | null;
  facility_name: string | null;
  series_id: string | null;
  repeat_rule: string | null;
  repeat_count: number | null;
  author_user_id: string;
  author_name: string;
  version: number;
};
const view = (c: CalendarRow) =>
  calendarSchema.parse({
    id: c.id,
    name: c.name,
    color: c.color,
    scope: c.scope,
    department_key: c.department_key,
    owner: { id: c.owner_user_id, name: c.owner_name },
    built_in: !!c.builtin_key,
  });
@Injectable()
export class Calendars {
  constructor(
    private readonly documents: DocumentsV2,
    private readonly identity: IdentityV2,
  ) {}
  private async actor(req: Request) {
    const user = await this.identity.session(req);
    if (!user.is_active) fail(403, 'FORBIDDEN', '비활성 계정입니다.');
    return user;
  }
  private async mutate<T>(fn: (db: Sql) => Promise<T>) {
    return transaction(this.documents.db, async (db) => {
      const lock = await rows(
        db,
        'SELECT id FROM calendar_write_lock WHERE id=1 FOR UPDATE',
      );
      if (!lock.length)
        fail(503, 'CALENDAR_NOT_READY', '캘린더 저장소를 준비하고 있습니다.');
      return fn(db);
    });
  }
  private async snapshot<T>(read: (db: Sql) => Promise<T>) {
    const db = await this.documents.db.getConnection();
    try {
      await db.query('SET TRANSACTION ISOLATION LEVEL REPEATABLE READ');
      await db.beginTransaction();
      try {
        const result = await read(db);
        await db.commit();
        return result;
      } catch (error) {
        await db.rollback();
        throw error;
      }
    } finally {
      db.release();
    }
  }
  private async calendar(db: Sql, id: string, user: IdentityUser) {
    const [c] = await rows<CalendarRow>(
      db,
      'SELECT * FROM calendar WHERE id=?',
      [id],
    );
    if (!c || !visibleCalendar(user, c))
      fail(404, 'CALENDAR_NOT_FOUND', '캘린더를 찾을 수 없습니다.');
    return c;
  }
  private visible(user: IdentityUser) {
    return {
      sql:
        "(scope='personal' AND owner_user_id=?)" +
        (user.role !== 'ADMIN'
          ? " OR (scope='team' AND department_key=?)"
          : ''),
      args: user.role === 'ADMIN' ? [user.id] : [user.id, user.department_key!],
    };
  }
  async list(req: Request) {
    const user = await this.actor(req);
    return this.mutate(async (db) => {
      for (const scope of (user.role === 'ADMIN'
        ? ['personal']
        : ['personal', 'team']) as ('personal' | 'team')[]) {
        const key =
          scope === 'personal'
            ? 'user:' + user.id
            : 'team:' + user.department_key;
        const [old] = await rows(
          db,
          'SELECT id FROM calendar WHERE builtin_key=?',
          [key],
        );
        // DEFAULT: lazily initialize built-in calendars; team owner is its first initializing member.
        if (!old)
          await write(
            db,
            'INSERT INTO calendar(id,name,color,scope,department_key,owner_user_id,owner_name,builtin_key) VALUES(?,?,?,?,?,?,?,?)',
            [
              randomUUID(),
              scope === 'personal' ? '내 일정' : '팀 일정',
              '#7D2030',
              scope,
              scope === 'team' ? user.department_key : null,
              user.id,
              user.name,
              key,
            ],
          );
      }
      const filter = this.visible(user);
      return calendarsResponseSchema.parse({
        items: (
          await rows<CalendarRow>(
            db,
            `SELECT * FROM calendar WHERE ${filter.sql} ORDER BY created_at,id`,
            filter.args,
          )
        ).map(view),
      });
    });
  }
  async create(req: Request, input: CreateCalendar) {
    const user = await this.actor(req);
    if (input.scope === 'team' && user.role === 'ADMIN')
      fail(403, 'FORBIDDEN', '관리자는 팀 캘린더를 만들 수 없습니다.');
    return this.mutate(async (db) => {
      const id = randomUUID();
      await write(
        db,
        'INSERT INTO calendar(id,name,color,scope,department_key,owner_user_id,owner_name) VALUES(?,?,?,?,?,?,?)',
        [
          id,
          input.name,
          input.color,
          input.scope,
          input.scope === 'team' ? user.department_key : null,
          user.id,
          user.name,
        ],
      );
      return view(await this.calendar(db, id, user));
    });
  }
  async change(req: Request, id: string, input?: UpdateCalendar) {
    const user = await this.actor(req);
    return this.mutate(async (db) => {
      const c = await this.calendar(db, id, user);
      if (!managesCalendar(user, c))
        fail(403, 'FORBIDDEN', '캘린더를 관리할 권한이 없습니다.');
      if (input) {
        await write(db, 'UPDATE calendar SET name=?,color=? WHERE id=?', [
          input.name ?? c.name,
          input.color ?? c.color,
          id,
        ]);
        return view(await this.calendar(db, id, user));
      }
      if (c.builtin_key)
        fail(409, 'CALENDAR_BUILT_IN', '기본 캘린더는 삭제할 수 없습니다.');
      if (
        (
          await rows(
            db,
            'SELECT id FROM calendar_event WHERE calendar_id=? LIMIT 1',
            [id],
          )
        ).length
      )
        fail(409, 'CALENDAR_NOT_EMPTY', '일정이 남아 있습니다.');
      await write(db, 'DELETE FROM calendar WHERE id=?', [id]);
    });
  }
  private async event(db: Sql, id: string, user: IdentityUser) {
    const [e] = await rows<EventRow>(
      db,
      'SELECT e.*,f.name AS facility_name FROM calendar_event e LEFT JOIN facility f ON f.id=e.facility_id WHERE e.id=?',
      [id],
    );
    if (!e) fail(404, 'EVENT_NOT_FOUND', '일정을 찾을 수 없습니다.');
    const [c] = await rows<CalendarRow>(
      db,
      'SELECT * FROM calendar WHERE id=?',
      [e.calendar_id],
    );
    if (!c || !visibleCalendar(user, c))
      fail(404, 'EVENT_NOT_FOUND', '일정을 찾을 수 없습니다.');
    return { e, c };
  }
  private async output(db: Sql, events: EventRow[], user: IdentityUser) {
    const items = [];
    for (const e of events) {
      const c = await this.calendar(db, e.calendar_id, user);
      const attendees = await rows<{ email: string; response: string | null }>(
        db,
        'SELECT email,response FROM calendar_event_attendee WHERE event_id=? ORDER BY email',
        [e.id],
      );
      let document_id = e.document_id;
      if (document_id) {
        const [d] = await rows<{ dept_key: string; status: string }>(
          db,
          'SELECT dept_key,status FROM document WHERE id=? AND deleted_at IS NULL',
          [document_id],
        );
        if (!d || !canRead(user, d)) document_id = null;
      }
      items.push({
        id: e.id,
        calendar_id: e.calendar_id,
        title: e.title,
        kind: e.kind,
        description: e.description,
        location: e.location,
        meeting_url: e.meeting_url,
        version: e.version,
        document_id,
        start_at: isoTime(e.start_at),
        end_at: isoTime(e.end_at),
        all_day: !!e.all_day,
        scope: c.scope,
        facility: e.facility_id
          ? { id: e.facility_id, name: e.facility_name }
          : null,
        attendees: attendees.map((a) => ({ ...a, user_id: null })),
        series: e.series_id
          ? {
              series_id: e.series_id,
              repeat_rule: e.repeat_rule,
              repeat_count: e.repeat_count,
            }
          : null,
        author: { id: e.author_user_id, name: e.author_name },
      });
    }
    return calendarEventsResponseSchema.parse({ items });
  }
  async events(req: Request, q: CalendarEventsQuery) {
    const user = await this.actor(req);
    return this.snapshot(async (db) => {
      const v = this.visible(user);
      const calendars = await rows<CalendarRow>(
        db,
        `SELECT * FROM calendar WHERE ${v.sql}`,
        v.args,
      );
      const ids = calendars
        .filter((c) => !q.calendar_ids || q.calendar_ids.includes(c.id))
        .map((c) => c.id);
      if (!ids.length) return { items: [] };
      const events = await rows<EventRow>(
        db,
        `SELECT e.*,f.name AS facility_name FROM calendar_event e LEFT JOIN facility f ON f.id=e.facility_id WHERE e.calendar_id IN (${ids.map(() => '?').join(',')}) AND e.start_at<? AND (e.end_at>? OR (e.start_at=e.end_at AND e.start_at>=?)) ${q.attendee_email ? 'AND EXISTS(SELECT 1 FROM calendar_event_attendee a WHERE a.event_id=e.id AND a.email=?)' : ''} ORDER BY e.start_at,e.id`,
        [
          ...ids,
          sqlTime(q.to),
          sqlTime(q.from),
          sqlTime(q.from),
          ...(q.attendee_email ? [q.attendee_email] : []),
        ],
      );
      return this.output(db, events, user);
    });
  }
  private async validate(
    db: Sql,
    user: IdentityUser,
    inputs: CreateCalendarEvent[],
    excluded: string[] = [],
  ) {
    for (const i of inputs) {
      await this.calendar(db, i.calendar_id, user);
      if (i.document_id) {
        const [doc] = await rows<{ dept_key: string; status: string }>(
          db,
          'SELECT dept_key,status FROM document WHERE id=? AND deleted_at IS NULL',
          [i.document_id],
        );
        if (!doc || !canRead(user, doc))
          fail(404, 'DOCUMENT_NOT_FOUND', '문서를 찾을 수 없습니다.');
      }
      if (!i.facility_id) continue;
      if (
        !(await rows(db, 'SELECT id FROM facility WHERE id=?', [i.facility_id]))
          .length
      )
        fail(404, 'FACILITY_NOT_FOUND', '설비를 찾을 수 없습니다.');
      const busy = await rows<{ start_at: string; end_at: string }>(
        db,
        `SELECT start_at,end_at FROM calendar_event WHERE facility_id=? AND start_at<? AND end_at>? ${excluded.length ? `AND id NOT IN (${excluded.map(() => '?').join(',')})` : ''} LIMIT 1`,
        [i.facility_id, sqlTime(i.end_at), sqlTime(i.start_at), ...excluded],
      );
      if (busy.length)
        throw new HttpException(
          {
            code: 'FACILITY_BUSY',
            message: '해당 시간에 설비가 예약되어 있습니다.',
            conflicts: busy.map((b) => ({
              start_at: isoTime(b.start_at),
              end_at: isoTime(b.end_at),
            })),
          },
          409,
        );
    }
    for (let a = 0; a < inputs.length; a++)
      for (let b = a + 1; b < inputs.length; b++)
        if (
          inputs[a].facility_id &&
          inputs[a].facility_id === inputs[b].facility_id &&
          overlaps(inputs[a], inputs[b])
        )
          fail(409, 'FACILITY_BUSY', '반복 일정의 설비 예약 시간이 겹칩니다.');
  }
  private async save(db: Sql, id: string, i: CreateCalendarEvent) {
    await write(
      db,
      'UPDATE calendar_event SET calendar_id=?,title=?,start_at=?,end_at=?,all_day=?,kind=?,document_id=?,description=?,location=?,meeting_url=?,facility_id=?,version=version+1 WHERE id=?',
      [
        i.calendar_id,
        i.title,
        sqlTime(i.start_at),
        sqlTime(i.end_at),
        i.all_day,
        i.kind,
        i.document_id,
        i.description,
        i.location,
        i.meeting_url,
        i.facility_id,
        id,
      ],
    );
    await this.attendees(db, id, i.attendees);
  }
  private async attendees(
    db: Sql,
    id: string,
    items: CreateCalendarEvent['attendees'],
  ) {
    await write(db, 'DELETE FROM calendar_event_attendee WHERE event_id=?', [
      id,
    ]);
    for (const a of items)
      await write(
        db,
        'INSERT INTO calendar_event_attendee(event_id,email,response) VALUES(?,?,?)',
        [id, a.email, a.response],
      );
  }
  async createEvent(req: Request, input: CreateCalendarEvent) {
    const user = await this.actor(req);
    return this.mutate(async (db) => {
      let expanded: CreateCalendarEvent[];
      try {
        expanded = occurrences(input).map((i) =>
          createCalendarEventSchema.parse(i),
        );
      } catch {
        fail(400, 'INVALID_INPUT', '반복 일정의 날짜 범위를 확인해 주세요.');
      }
      await this.validate(db, user, expanded);
      const ids = [];
      const series = input.repeat ? randomUUID() : null;
      for (const i of expanded) {
        const id = randomUUID();
        ids.push(id);
        await write(
          db,
          'INSERT INTO calendar_event(id,calendar_id,title,start_at,end_at,all_day,kind,document_id,description,location,meeting_url,facility_id,series_id,repeat_rule,repeat_count,author_user_id,author_name) VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)',
          [
            id,
            i.calendar_id,
            i.title,
            sqlTime(i.start_at),
            sqlTime(i.end_at),
            i.all_day,
            i.kind,
            i.document_id,
            i.description,
            i.location,
            i.meeting_url,
            i.facility_id,
            series,
            input.repeat?.rule ?? null,
            input.repeat?.count ?? null,
            user.id,
            user.name,
          ],
        );
        await this.attendees(db, id, i.attendees);
      }
      return this.output(
        db,
        await rows<EventRow>(
          db,
          `SELECT e.*,f.name AS facility_name FROM calendar_event e LEFT JOIN facility f ON f.id=e.facility_id WHERE e.id IN (${ids.map(() => '?').join(',')}) ORDER BY e.start_at,e.id`,
          ids,
        ),
        user,
      );
    });
  }
  async changeEvent(
    req: Request,
    id: string,
    apply: 'this' | 'series',
    input?: UpdateCalendarEvent,
  ) {
    const user = await this.actor(req);
    return this.mutate(async (db) => {
      const selected = await this.event(db, id, user);
      if (input && input.version !== selected.e.version)
        fail(409, 'VERSION_CONFLICT', '최신 일정을 확인해 주세요.');
      const ids =
        apply === 'series' && selected.e.series_id
          ? (
              await rows<{ id: string }>(
                db,
                'SELECT id FROM calendar_event WHERE series_id=? ORDER BY id',
                [selected.e.series_id],
              )
            ).map((r) => r.id)
          : [id];
      const targets = [];
      for (const target of ids) {
        const value = await this.event(db, target, user);
        if (!managesEvent(user, value.c, value.e.author_user_id))
          fail(403, 'FORBIDDEN', '일정을 변경할 권한이 없습니다.');
        targets.push(value.e);
      }
      if (!input) {
        for (const target of ids)
          await write(db, 'DELETE FROM calendar_event WHERE id=?', [target]);
        return;
      }
      const changes: CreateCalendarEvent[] = [];
      for (const e of targets) {
        const oldAttendees = await rows<{
          email: string;
          response: 'accepted' | 'declined' | 'tentative' | null;
        }>(
          db,
          'SELECT email,response FROM calendar_event_attendee WHERE event_id=?',
          [e.id],
        );
        const shift = (field: 'start_at' | 'end_at') =>
          input[field]
            ? new Date(
                Date.parse(isoTime(e[field])) +
                  Date.parse(input[field]!) -
                  Date.parse(isoTime(selected.e[field])),
              ).toISOString()
            : isoTime(e[field]);
        const { version: _version, ...patch } = input;
        const parsed = createCalendarEventSchema.safeParse({
          calendar_id: e.calendar_id,
          title: e.title,
          all_day: !!e.all_day,
          kind: e.kind,
          document_id: e.document_id,
          description: e.description,
          location: e.location,
          meeting_url: e.meeting_url,
          facility_id: e.facility_id,
          attendees: oldAttendees,
          ...patch,
          start_at: shift('start_at'),
          end_at: shift('end_at'),
        });
        if (!parsed.success)
          fail(400, 'INVALID_INPUT', '일정 시간과 입력값을 확인해 주세요.');
        changes.push(parsed.data);
      }
      await this.validate(db, user, changes, ids);
      for (let i = 0; i < ids.length; i++)
        await this.save(db, ids[i], changes[i]);
      const result = [];
      for (const target of ids)
        result.push((await this.event(db, target, user)).e);
      return this.output(db, result, user);
    });
  }
  async facilities(req: Request) {
    await this.actor(req);
    return facilitiesResponseSchema.parse({
      items: await rows(
        this.documents.db,
        'SELECT id,name FROM facility ORDER BY name,id',
      ),
    });
  }
  async favorites(req: Request, email?: string, remove = false) {
    const user = await this.actor(req);
    if (email) {
      if (remove)
        await write(
          this.documents.db,
          'DELETE FROM calendar_member_favorite WHERE user_id=? AND email=?',
          [user.id, email],
        );
      else
        await write(
          this.documents.db,
          'INSERT INTO calendar_member_favorite(user_id,email) VALUES(?,?) ON DUPLICATE KEY UPDATE email=VALUES(email)',
          [user.id, email],
        );
      return;
    }
    return calendarFavoritesResponseSchema.parse({
      items: (
        await rows<{ email: string; created_at: string }>(
          this.documents.db,
          'SELECT email,created_at FROM calendar_member_favorite WHERE user_id=? ORDER BY email',
          [user.id],
        )
      ).map((r) => ({ ...r, created_at: isoTime(r.created_at) })),
    });
  }
}
