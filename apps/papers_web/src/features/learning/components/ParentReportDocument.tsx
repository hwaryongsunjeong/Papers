'use client';
import {
  reportDate,
  reportPeriodText,
  scoreText,
  type ParentReportData,
} from '../utils/reports';
import { ScoreTrend } from './ReportCharts';
import styles from './ParentReportDocument.module.css';

type Data = ParentReportData['data'];
type Preview = Pick<Data, 'period' | 'learner'>;

export function ParentReportDocument({ report }: { report: ParentReportData }) {
  return <ParentReportPaper {...report.data} />;
}

export function ParentReportPaper({
  learner,
  period,
  quizzes,
  generated_at,
  narrative,
}: Preview & Partial<Pick<Data, 'quizzes' | 'generated_at' | 'narrative'>>) {
  const courses = learner.progress;
  const done = courses.filter((t) => t.completed).length;
  const next =
    courses.find((t) => !t.completed && t.progress > 0) ??
    courses.find((t) => !t.completed);
  const review = quizzes?.find((q) => q.score !== null && q.score < 70);
  const scored = quizzes?.filter((q) => q.score !== null) ?? [];
  const metrics = [
    ['수강 강좌', courses.length, '개'],
    ['영상 시청', learner.video_views, '개'],
    ['퀴즈 응시', learner.quiz_attempts, '회'],
    ['퀴즈 평균', learner.average_score, '점'],
  ] as const;
  return (
    <article className={styles.paper} data-learning-report="parent">
      <div className={styles.brand}>
        <strong>
          <svg width="28" height="28" viewBox="0 0 36 36" aria-hidden="true">
            <path d="M2 6L17 11V33L2 27Z" fill="#a22346" />
            <path d="M19 11L34 6V27L19 33Z" fill="#cc4260" />
            <path d="M18 9L7 4L21 1L30 4Z" fill="#f18b70" />
          </svg>
          에듀페이퍼스
        </strong>
        <small>
          {generated_at
            ? '발행일　' + reportDate(generated_at)
            : '생성 전 미리보기'}
        </small>
      </div>
      <h2>
        <span>{learner.name}</span>의 학습 리포트
      </h2>
      <small>학습 기간　{reportPeriodText(period)}</small>
      <dl>
        {metrics.map(([label, value, unit]) => (
          <div key={label}>
            <dt>{label}</dt>
            <dd>
              <b>{value === null ? '—' : value.toLocaleString('ko-KR')}</b>
              {value !== null && unit}
            </dd>
          </div>
        ))}
      </dl>
      {narrative && <p>{narrative}</p>}
      <h3>
        <span>
          <em>01</em>강좌별 진도
        </span>
        <small>
          완강 {done} / {courses.length}개
        </small>
      </h3>
      {courses.length ? (
        courses.map((t) => (
          <div key={t.track_id} className={styles.course}>
            <strong>{t.title}</strong>
            <div aria-hidden="true">
              <i
                style={{ width: Math.min(100, Math.max(0, t.progress)) + '%' }}
              />
            </div>
            <b>{t.progress}%</b>
            <small>
              {t.completed ? '완강' : t.progress ? '학습 중' : '시작 전'}
            </small>
          </div>
        ))
      ) : (
        <p className={styles.empty}>이 기간에 기록된 강좌가 없습니다.</p>
      )}
      <h3>
        <span>
          <em>02</em>퀴즈 기록
        </span>
        <small>재응시 포함</small>
      </h3>
      {quizzes?.length ? (
        <>
          {scored.length > 1 && (
            <div className={styles.trend}>
              <small>
                응시 순서별 점수
                {learner.average_score !== null &&
                  ` · 점선은 평균 ${learner.average_score}점입니다.`}
              </small>
              <ScoreTrend
                avg={learner.average_score}
                rows={scored.map((q, i) => ({
                  label: `${i + 1}회`,
                  value: q.score ?? 0,
                }))}
              />
            </div>
          )}
          <table aria-label="퀴즈 점수">
            <thead>
              <tr>
                <th>퀴즈 · 강좌</th>
                <th>응시일</th>
                <th>점수</th>
              </tr>
            </thead>
            <tbody>
              {quizzes.map((q, i) => (
                <tr key={i}>
                  <td>
                    <strong>{q.title}</strong>
                    <small>{q.track_title}</small>
                  </td>
                  <td>{reportDate(q.submitted_at)}</td>
                  <td>{scoreText(q.score)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </>
      ) : (
        <p className={styles.empty}>
          {!quizzes && learner.quiz_attempts
            ? '리포트를 생성하면 개별 퀴즈의 응시일과 점수가 표시됩니다.'
            : '이 기간에 응시한 퀴즈가 없습니다.'}
        </p>
      )}
      <div className={styles.tip}>
        <strong>가정에서 함께해 주세요</strong>
        {done > 0 &&
          `강좌 ${done}개를 완강했습니다. 끝까지 공부한 노력을 칭찬해 주세요. `}
        {review
          ? `‘${review.title}’ 퀴즈에서 어려웠던 문제를 함께 다시 풀어 보세요.`
          : next
            ? `‘${next.title}’ 강좌를 ${next.progress ? '이어서 볼' : '시작할'} 시간을 자녀와 함께 정해 보세요.`
            : '가장 기억에 남은 내용을 자녀가 직접 설명해 볼 수 있도록 질문해 주세요.'}
      </div>
      <div className={styles.foot}>
        <small>에듀페이퍼스　·　모든 날짜는 한국 시간 기준입니다.</small>
        <small>개인정보가 포함된 자료입니다.</small>
      </div>
    </article>
  );
}
