import { randomInt } from 'node:crypto';
import { lmsDeviceSchema } from '@papers/schemas';
import { rows, write, type Sql } from '@papers/server';
export async function seedLearners(tx: Sql) {
  // DEFAULT: keep all three activity levels represented in a fresh demo.
  const levels = ['low', 'mid', 'high', 'low', 'mid'];
  const devices = lmsDeviceSchema.options;
  for (let i = 1; i <= 5; i++) {
    const id = `learner0${i}`;
    if (
      (await rows(tx, 'SELECT user_id FROM learner WHERE user_id=?', [id]))
        .length
    )
      continue;
    const [level] = levels.splice(randomInt(levels.length), 1);
    const sessions =
      level === 'low'
        ? randomInt(0, 5)
        : level === 'mid'
          ? randomInt(5, 15)
          : randomInt(15, 31);
    await write(
      tx,
      'INSERT INTO learner(user_id,name,join_date,activity_level,monthly_sessions,preferred_device_os) VALUES (?,?,?,?,?,?)',
      [
        id,
        `학습자 ${i}`,
        `2026-10-${String(randomInt(1, 32)).padStart(2, '0')} 00:00:00.000`,
        level,
        sessions,
        devices[randomInt(devices.length)],
      ],
    );
    await write(
      tx,
      "INSERT INTO guardian_consent(user_id,guardian_email,consent_flag,consent_updated_at) VALUES (?,?,?,'2026-11-01 00:00:00.000')",
      [id, `parent0${i}@example.com`, i !== 5],
    );
    // Preserve the former learner01 demo's three enrollments; other learners start empty.
    if (i === 1) {
      for (const item of [
        {
          track: 'integer-m1',
          at: '2026-11-20',
          last: 'integer-m1-v3',
          done: ['integer-m1-v1', 'integer-m1-v2', 'integer-m1-q1'],
        },
        {
          track: 'python-first',
          at: '2026-12-01',
          last: 'python-first-v2',
          done: ['python-first-v1'],
        },
        {
          track: 'tense-basic',
          at: '2026-12-09',
          last: 'tense-basic-v1',
          done: [],
        },
      ]) {
        await write(
          tx,
          'INSERT INTO enrollment(user_id,track_id,enrolled_at,last_content_id) VALUES (?,?,?,?)',
          [id, item.track, item.at + ' 00:00:00.000', item.last],
        );
        for (const contentId of item.done)
          await write(
            tx,
            'INSERT INTO completion(user_id,content_id,completed_at) VALUES (?,?,?)',
            [id, contentId, item.at + ' 00:00:00.000'],
          );
      }
    }
  }
}
