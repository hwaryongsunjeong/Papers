import { Injectable, OnModuleDestroy } from '@nestjs/common';
import { database, fail, rows, transaction } from '@papers/server';
import { lmsLearnerSchema, lmsEnrollmentsSchema } from '@papers/schemas';

type LearnerRow = {
  user_id: string;
  name: string;
  guardian_email: string;
  consent_flag: number;
  consent_updated_at: string;
};
const learnerSelect = `SELECT l.user_id,l.name,g.guardian_email,g.consent_flag,g.consent_updated_at FROM learner l JOIN guardian_consent g ON g.user_id=l.user_id`;
export function utc(value: string) {
  return new Date(value.replace(' ', 'T') + 'Z').toISOString();
}
export function maskGuardianEmail(email: string) {
  const [local, domain] = email.split('@');
  return `${local.slice(0, 1)}*******${local.length > 1 ? local.slice(-1) : ''}@${domain}`;
}
function profile(row: LearnerRow) {
  return lmsLearnerSchema.parse({
    user_id: row.user_id,
    name: row.name,
    guardian_email_masked: maskGuardianEmail(row.guardian_email),
    consent: {
      granted: Boolean(row.consent_flag),
      updated_at: utc(row.consent_updated_at),
    },
  });
}
@Injectable()
export class Learners implements OnModuleDestroy {
  private readonly db = database('lms');
  async onModuleDestroy() {
    await this.db.end();
  }
  async list() {
    return {
      items: (
        await rows<LearnerRow>(this.db, learnerSelect + ' ORDER BY l.user_id')
      ).map(profile),
    };
  }
  async detail(id: string) {
    const [row] = await rows<LearnerRow>(
      this.db,
      learnerSelect + ' WHERE l.user_id=?',
      [id],
    );
    if (!row) fail(404, 'LEARNER_NOT_FOUND', '학습자를 찾을 수 없습니다.');
    return profile(row);
  }
  async enrollments(id: string) {
    return transaction(this.db, async (tx) => {
      if (
        !(await rows(tx, 'SELECT user_id FROM learner WHERE user_id=?', [id]))
          .length
      )
        fail(404, 'LEARNER_NOT_FOUND', '학습자를 찾을 수 없습니다.');
      const enrollments = await rows<{
        track_id: string;
        enrolled_at: string;
        last_content_id: string | null;
        completed_at: string | null;
        total: number;
      }>(
        tx,
        `SELECT e.track_id,e.enrolled_at,e.completed_at,
        CASE WHEN last_c.track_id=e.track_id AND last_c.content_type IN ('video','quiz') THEN e.last_content_id ELSE NULL END AS last_content_id,
        (SELECT COUNT(*) FROM content c WHERE c.track_id=e.track_id AND c.content_type IN ('video','quiz')) AS total
        FROM enrollment e LEFT JOIN content last_c ON last_c.content_id=e.last_content_id
        WHERE e.user_id=? ORDER BY e.enrolled_at DESC,e.track_id`,
        [id],
      );
      const completed = await rows<{ track_id: string; content_id: string }>(
        tx,
        `SELECT c.track_id,c.content_id FROM completion done JOIN content c ON c.content_id=done.content_id JOIN section s ON s.section_id=c.section_id
        WHERE done.user_id=? AND c.content_type IN ('video','quiz') ORDER BY s.position,c.position,c.content_id`,
        [id],
      );
      return lmsEnrollmentsSchema.parse({
        items: enrollments.map((e) => {
          const ids = completed
            .filter((c) => c.track_id === e.track_id)
            .map((c) => c.content_id);
          return {
            track_id: e.track_id,
            enrolled_at: utc(e.enrolled_at),
            last_content_id: e.last_content_id,
            completed_content_ids: ids,
            progress: e.total ? Math.floor((ids.length / e.total) * 100) : 0,
            completed: e.completed_at !== null,
            completed_at: e.completed_at ? utc(e.completed_at) : null,
          };
        }),
      });
    });
  }
}
