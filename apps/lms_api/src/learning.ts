import { Injectable, type OnModuleDestroy } from '@nestjs/common';
import { randomUUID } from 'node:crypto';
import {
  database,
  rows,
  write,
  transaction,
  fail,
  digest,
  type Sql,
} from '@papers/server';
import {
  lmsLearningContentSchema,
  type LmsEvent,
  type LmsQuizSubmit,
} from '@papers/schemas';
type Content = {
  content_id: string;
  track_id: string;
  content_type: string;
  title: string;
  duration_sec: number | null;
  summary: string | null;
};
type Question = {
  question_id: string;
  prompt: string;
  correct_choice_index: number;
  explanation: string | null;
};
const sqlTime = (v: string) =>
  new Date(v).toISOString().slice(0, 23).replace('T', ' ');
export function quizScore(correct: number, total: number) {
  return Math.round((correct / total) * 100);
}
@Injectable()
export class Learning implements OnModuleDestroy {
  private readonly db = database('lms');
  async onModuleDestroy() {
    await this.db.end();
  }
  private async content(db: Sql, id: string) {
    const [c] = await rows<Content>(
      db,
      'SELECT * FROM content WHERE content_id=?',
      [id],
    );
    if (!c) fail(404, 'CONTENT_NOT_FOUND', '수업을 찾을 수 없습니다.');
    return c;
  }
  private async questions(db: Sql, id: string) {
    return rows<Question>(
      db,
      'SELECT * FROM question WHERE content_id=? ORDER BY position',
      [id],
    );
  }
  async detail(id: string) {
    const c = await this.content(this.db, id);
    if (c.content_type === 'track')
      fail(404, 'CONTENT_NOT_FOUND', '수업을 찾을 수 없습니다.');
    const questions = await this.questions(this.db, id);
    const items = [];
    for (const q of questions)
      items.push({
        question_id: q.question_id,
        prompt: q.prompt,
        choices: await rows<{ choice_index: number; text: string }>(
          this.db,
          'SELECT choice_index,text FROM choice WHERE question_id=? ORDER BY choice_index',
          [q.question_id],
        ),
      });
    return lmsLearningContentSchema.parse({ ...c, questions: items });
  }
  async progress(user: string, id: string) {
    if (
      !(
        await rows(this.db, 'SELECT user_id FROM learner WHERE user_id=?', [
          user,
        ])
      ).length
    )
      fail(404, 'LEARNER_NOT_FOUND', '학습자를 찾을 수 없습니다.');
    await this.content(this.db, id);
    const [p] = await rows<{ position_sec: number; watched_sec: number }>(
      this.db,
      'SELECT position_sec,watched_sec FROM content_progress WHERE user_id=? AND content_id=?',
      [user, id],
    );
    return {
      ...(p ?? { position_sec: 0, watched_sec: 0 }),
      completed: !!(
        await rows(
          this.db,
          'SELECT id FROM completion WHERE user_id=? AND content_id=?',
          [user, id],
        )
      ).length,
    };
  }
  async record(input: LmsEvent | LmsQuizSubmit) {
    const isQuiz = 'answers' in input;
    const event = isQuiz ? 'quiz_submit' : input.event_name;
    const hash = digest(JSON.stringify(input));
    return transaction(this.db, async (db) => {
      // Serialize each learner's mutations, including duplicate retries and course completion.
      if (
        !(
          await rows(db, 'SELECT user_id FROM learner WHERE user_id=?', [
            input.user_id,
          ])
        ).length
      )
        fail(404, 'LEARNER_NOT_FOUND', '학습자를 찾을 수 없습니다.');
      await write(
        db,
        'INSERT INTO learning_lock(user_id) VALUES(?) ON DUPLICATE KEY UPDATE user_id=VALUES(user_id)',
        [input.user_id],
      );
      await rows(
        db,
        'SELECT user_id FROM learning_lock WHERE user_id=? FOR UPDATE',
        [input.user_id],
      );
      const [old] = await rows<{ request_hash: string; result: unknown }>(
        db,
        'SELECT request_hash,result FROM learning_log WHERE log_id=? FOR UPDATE',
        [input.log_id],
      );
      if (old) {
        if (old.request_hash !== hash)
          fail(409, 'EVENT_CONFLICT', '이미 처리된 기록과 요청이 다릅니다.');
        return typeof old.result === 'string'
          ? JSON.parse(old.result)
          : old.result;
      }
      if (
        Date.parse(input.event_time) > Date.now() + 300000 ||
        Date.parse(input.event_time) < Date.now() - 86400000
      )
        fail(400, 'INVALID_TIME', '학습 시각을 확인해 주세요.');
      const c = await this.content(db, input.content_id);
      const expected =
        event === 'course_start'
          ? 'track'
          : event.startsWith('quiz_')
            ? 'quiz'
            : 'video';
      if (c.content_type !== expected)
        fail(
          400,
          'CONTENT_TYPE_MISMATCH',
          '수업 종류와 학습 기록이 일치하지 않습니다.',
        );
      // Every accepted event can create an enrollment, including a direct lesson link.
      const [track] = await rows<{ retired_at: string | null }>(
        db,
        'SELECT retired_at FROM track WHERE track_id=? FOR SHARE',
        [c.track_id],
      );
      if (track.retired_at) {
        const [enrolled] = await rows(
          db,
          'SELECT 1 FROM enrollment WHERE user_id=? AND track_id=? FOR SHARE',
          [input.user_id, c.track_id],
        );
        if (!enrolled)
          fail(409, 'TRACK_RETIRED', '종료된 강좌는 새로 수강할 수 없습니다.');
      }
      let percent = 0,
        complete = false;
      let quiz:
        | {
            score: number;
            correct: number;
            questions: {
              question_id: string;
              correct_choice_index: number;
              explanation: string | null;
              correct: boolean;
            }[];
          }
        | undefined;
      if (isQuiz) {
        const questions = await this.questions(db, c.content_id);
        const answers = new Map(
          input.answers.map((a) => [a.question_id, a.choice_index]),
        );
        if (
          !questions.length ||
          questions.length !== input.answers.length ||
          answers.size !== questions.length
        )
          fail(400, 'INVALID_ANSWERS', '모든 문항에 한 번씩 답해 주세요.');
        const result = [];
        for (const q of questions) {
          const selected = answers.get(q.question_id);
          if (
            selected === undefined ||
            (selected !== null &&
              !(
                await rows(
                  db,
                  'SELECT choice_index FROM choice WHERE question_id=? AND choice_index=?',
                  [q.question_id, selected],
                )
              ).length)
          )
            fail(400, 'INVALID_ANSWERS', '문항과 선택 답을 확인해 주세요.');
          result.push({
            question_id: q.question_id,
            correct_choice_index: q.correct_choice_index,
            explanation: q.explanation,
            correct: selected === q.correct_choice_index,
          });
        }
        const correct = result.filter((q) => q.correct).length;
        quiz = {
          score: quizScore(correct, result.length),
          correct,
          questions: result,
        };
        complete = true;
        percent = 100;
      } else if (expected === 'video') {
        if (
          input.position_sec === undefined ||
          input.watched_sec === undefined ||
          input.playback_rate === undefined ||
          input.position_sec > c.duration_sec! ||
          input.watched_sec > c.duration_sec! ||
          (input.previous_position_sec ?? 0) > c.duration_sec!
        )
          fail(400, 'INVALID_PLAYBACK', '영상 재생 정보를 확인해 주세요.');
        if (event === 'video_seek' && input.previous_position_sec === undefined)
          fail(400, 'INVALID_PLAYBACK', '이전 재생 위치가 필요합니다.');
        const [p] = await rows<{ watched_sec: number }>(
          db,
          'SELECT watched_sec FROM content_progress WHERE user_id=? AND content_id=? FOR UPDATE',
          [input.user_id, c.content_id],
        );
        const watched = Math.max(p?.watched_sec ?? 0, input.watched_sec);
        // DEFAULT: the LMS contract completes on video_complete at 90% playback position.
        percent = Math.min(
          100,
          Math.floor((input.position_sec / c.duration_sec!) * 100 + 1e-8),
        );
        complete = event === 'video_complete' && percent >= 90;
        if (event === 'video_complete' && !complete)
          fail(
            400,
            'INCOMPLETE_VIDEO',
            '영상 학습이 아직 완료되지 않았습니다.',
          );
        await write(
          db,
          `INSERT INTO content_progress(user_id,content_id,position_sec,watched_sec,event_time) VALUES(?,?,?,?,?) ON DUPLICATE KEY UPDATE position_sec=IF(VALUES(event_time)>=event_time,VALUES(position_sec),position_sec),watched_sec=GREATEST(watched_sec,VALUES(watched_sec)),event_time=GREATEST(event_time,VALUES(event_time))`,
          [
            input.user_id,
            c.content_id,
            input.position_sec,
            watched,
            sqlTime(input.event_time),
          ],
        );
      } else if (
        input.position_sec !== undefined ||
        input.watched_sec !== undefined ||
        input.playback_rate !== undefined ||
        input.previous_position_sec !== undefined
      )
        fail(400, 'INVALID_EVENT', '재생 정보는 영상에만 사용할 수 있습니다.');
      await write(
        db,
        `INSERT INTO enrollment(user_id,track_id,enrolled_at,last_content_id,last_event_time) VALUES(?,?,UTC_TIMESTAMP(3),?,?) ON DUPLICATE KEY UPDATE last_content_id=IF(last_event_time IS NULL OR VALUES(last_event_time)>=last_event_time,COALESCE(VALUES(last_content_id),last_content_id),last_content_id),last_event_time=GREATEST(COALESCE(last_event_time,VALUES(last_event_time)),VALUES(last_event_time))`,
        [
          input.user_id,
          c.track_id,
          c.content_type === 'track' ? null : c.content_id,
          sqlTime(input.event_time),
        ],
      );
      if (complete)
        await write(
          db,
          'INSERT IGNORE INTO completion(user_id,content_id,completed_at) VALUES(?,?,UTC_TIMESTAMP(3))',
          [input.user_id, c.content_id],
        );
      await write(
        db,
        `UPDATE enrollment SET completed_at=COALESCE(completed_at,UTC_TIMESTAMP(3)) WHERE user_id=? AND track_id=? AND (SELECT COUNT(*) FROM completion done JOIN content c ON c.content_id=done.content_id WHERE c.track_id=? AND done.user_id=? AND c.content_type IN ('video','quiz')) * 100 >= 90 * (SELECT COUNT(*) FROM content c WHERE c.track_id=? AND c.content_type IN ('video','quiz'))`,
        [input.user_id, c.track_id, c.track_id, input.user_id, c.track_id],
      );
      const result = {
        log_id: input.log_id,
        completed: complete,
        progress_status: percent,
        ...quiz,
      };
      const received_at = new Date().toISOString();
      const payload = {
        received_at,
        log_id: input.log_id,
        event_time: input.event_time,
        user_id: input.user_id,
        content_id: c.content_id,
        event_name: event,
        progress_status: percent,
        score: quiz?.score ?? null,
        schema_version: '1.0',
        batch_id: null,
        device_os: input.device_os,
        track_id: c.track_id,
        content_type: c.content_type,
      };
      await write(
        db,
        `INSERT INTO learning_log(log_id,event_time,user_id,content_id,event_name,progress_status,score,schema_version,batch_id,device_os,content_type,track_id,position_sec,previous_position_sec,playback_rate,request_hash,result) VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)`,
        [
          input.log_id,
          sqlTime(input.event_time),
          input.user_id,
          c.content_id,
          event,
          percent,
          quiz?.score ?? null,
          '1.0',
          null,
          input.device_os,
          c.content_type,
          c.track_id,
          isQuiz ? null : (input.position_sec ?? null),
          isQuiz ? null : (input.previous_position_sec ?? null),
          isQuiz ? null : (input.playback_rate ?? null),
          hash,
          JSON.stringify(result),
        ],
      );
      if (isQuiz)
        for (const q of quiz!.questions)
          await write(
            db,
            'INSERT INTO quiz_response(log_id,question_id,choice_index,correct) VALUES(?,?,?,?)',
            [
              input.log_id,
              q.question_id,
              input.answers.find((a) => a.question_id === q.question_id)!
                .choice_index,
              q.correct,
            ],
          );
      const messages: [string, unknown][] = [
        ['lms.learning_log.recorded', payload],
      ];
      if (isQuiz || c.content_type === 'video')
        messages.push([
          'lms.learning_detail.recorded',
          {
            log_id: input.log_id,
            playback: isQuiz
              ? null
              : {
                  position_sec: input.position_sec,
                  prev_position_sec: input.previous_position_sec ?? null,
                  playback_rate: input.playback_rate,
                },
            answers: isQuiz
              ? quiz!.questions.map((q) => ({
                  question_id: q.question_id,
                  selected_choice_index: input.answers.find(
                    (a) => a.question_id === q.question_id,
                  )!.choice_index,
                  is_correct: q.correct,
                }))
              : null,
          },
        ]);
      for (const [type, body] of messages)
        await write(
          db,
          'INSERT INTO lms_outbox(event_id,log_id,event_type,payload) VALUES(?,?,?,?)',
          [randomUUID(), input.log_id, type, JSON.stringify(body)],
        );
      return result;
    });
  }
}
