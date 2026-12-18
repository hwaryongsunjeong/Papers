import { Injectable, OnModuleDestroy } from '@nestjs/common';
import { database, fail, rows, write, transaction } from '@papers/server';
import {
  lmsLearnerSchema,
  lmsEnrollmentsSchema,
  lmsCurrentConsentSchema,
  type LmsConsentChange,
} from '@papers/schemas';

import { enqueueLearner, lockConsent } from './reference.js';
type LearnerRow = {
  version: number;
  user_id: string;
  name: string;
  guardian_email: string;
  consent_flag: number;
  consent_updated_at: string;
};
const learnerSelect = `SELECT l.user_id,l.name,g.guardian_email,g.consent_flag,g.consent_updated_at,g.version FROM learner l JOIN guardian_consent g ON g.user_id=l.user_id`;
export function utc(value: string) {
  return new Date(value.replace(' ', 'T') + 'Z').toISOString();
}
export function maskGuardianEmail(email: string) {
  const [local, domain, extra] = email.split('@');
  if (!local || !domain || extra !== undefined) return '*******';
  const first = local.length > 1 ? local.slice(0, 1) : '';
  const last = local.length > 2 ? local.slice(-1) : '';
  const masked = `${first}*******${last}@${domain}`;
  return masked.length <= 254 ? masked : '*******';
}
function profile(row: LearnerRow) {
  return lmsLearnerSchema.parse({
    user_id: row.user_id,
    name: row.name,
    guardian_email_masked: maskGuardianEmail(row.guardian_email),
    consent: {
      granted: Boolean(row.consent_flag),
      version: row.version,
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
  async currentConsent(id: string) {
    const [r] = await rows<LearnerRow>(
      this.db,
      learnerSelect + ' WHERE l.user_id=?',
      [id],
    );
    if (!r) fail(404, 'LEARNER_NOT_FOUND', '학습자를 찾을 수 없습니다.');
    return lmsCurrentConsentSchema.parse({
      user_id: id,
      guardian_email: r.guardian_email,
      granted: Boolean(r.consent_flag),
      version: r.version,
      updated_at: utc(r.consent_updated_at),
    });
  }
  async changeConsent(id: string, input: LmsConsentChange) {
    return transaction(this.db, async (tx) => {
      const current = await lockConsent(tx, id);
      if (!current)
        fail(404, 'LEARNER_NOT_FOUND', '학습자를 찾을 수 없습니다.');
      const [previous] = await rows<{
        user_id: string;
        granted: number;
        expected_version: number;
      }>(
        tx,
        'SELECT user_id,granted,expected_version FROM guardian_consent_history WHERE request_id=?',
        [input.request_id],
      );
      if (previous) {
        if (
          previous.user_id !== id ||
          Boolean(previous.granted) !== input.granted ||
          previous.expected_version !== input.expected_version
        )
          fail(409, 'REQUEST_CONFLICT', '같은 요청 ID의 내용이 다릅니다.');
        return profile(current);
      }
      if (current.version !== input.expected_version)
        fail(
          409,
          'CONSENT_CONFLICT',
          '동의 정보가 변경되었습니다. 최신 정보를 불러온 뒤 다시 시도해 주세요.',
        );
      // Check the version first: a stale choice must not look like a successful edit.
      if (Boolean(current.consent_flag) === input.granted)
        return profile(current);
      await write(
        tx,
        'UPDATE guardian_consent SET consent_flag=?,version=version+1,consent_updated_at=UTC_TIMESTAMP(3) WHERE user_id=?',
        [input.granted, id],
      );
      try {
        await write(
          tx,
          `INSERT INTO guardian_consent_history(request_id,user_id,granted,previous_granted,expected_version,version,changed_at) SELECT ?,user_id,consent_flag,?,?,version,consent_updated_at FROM guardian_consent WHERE user_id=?`,
          [
            input.request_id,
            Boolean(current.consent_flag),
            input.expected_version,
            id,
          ],
        );
      } catch (error) {
        // Separate learners lock different rows, but request IDs are globally unique.
        if (
          error instanceof Error &&
          'code' in error &&
          error.code === 'ER_DUP_ENTRY'
        )
          fail(409, 'REQUEST_CONFLICT', '같은 요청 ID의 내용이 다릅니다.');
        throw error;
      }
      await enqueueLearner(tx, id);
      const [saved] = await rows<LearnerRow>(
        tx,
        learnerSelect + ' WHERE l.user_id=?',
        [id],
      );
      return profile(saved);
    });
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
