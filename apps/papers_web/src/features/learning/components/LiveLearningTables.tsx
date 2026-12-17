import type { LearningDashboardResponse } from '@papers/schemas';
import { Button } from '@/components/ui';
import { cardBox } from './ChartCard';
import { num } from '../utils/format';

const cell = 'px-4 py-3 text-left';

export function LiveLearningTables({
  data,
  onLearner,
}: {
  data: LearningDashboardResponse;
  onLearner: (id: string) => void;
}) {
  return (
    <>
      <section
        className={`${cardBox} min-w-0 overflow-hidden`}
        aria-labelledby="live-learners-title"
      >
        <div className="p-5">
          <h2 id="live-learners-title" className="font-semibold">
            학습자별 현황
          </h2>
          <p className="mt-1 text-sm text-muted-foreground">
            선택한 기간에 활동한 학습자의 집계입니다.
          </p>
        </div>
        {data.learners.length === 0 ? (
          <p className="px-5 pb-8 text-sm text-muted-foreground">
            선택한 기간에 활동한 학습자가 없어요.
          </p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[720px] text-sm">
              <caption className="sr-only">
                학습자별 학습 로그, 영상 조회, 퀴즈 제출과 강좌 진도
              </caption>
              <thead className="bg-muted/50 text-xs text-muted-foreground">
                <tr>
                  {[
                    '학습자',
                    '학습 로그',
                    '영상 조회',
                    '퀴즈 제출',
                    '평균 점수',
                    '강좌 진도',
                  ].map((title) => (
                    <th key={title} scope="col" className={cell}>
                      {title}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {data.learners.map((learner) => (
                  <tr
                    key={learner.user_id}
                    className="border-t border-border/50 align-top"
                  >
                    <th scope="row" className={`${cell} font-normal`}>
                      <Button
                        variant="link"
                        className="h-auto min-h-11 p-0"
                        onClick={() => onLearner(learner.user_id)}
                      >
                        {learner.name}
                      </Button>
                      <span className="block text-xs text-muted-foreground">
                        {learner.user_id}
                      </span>
                    </th>
                    <td className={cell}>{num(learner.events)}</td>
                    <td className={cell}>{num(learner.video_views)}</td>
                    <td className={cell}>{num(learner.quiz_attempts)}</td>
                    <td className={cell}>
                      {learner.average_score === null
                        ? '—'
                        : `${learner.average_score.toFixed(1)}점`}
                    </td>
                    <td className={cell}>
                      {learner.progress.length === 0 ? (
                        '—'
                      ) : (
                        <ul className="space-y-2">
                          {learner.progress.map((track) => (
                            <li key={track.track_id}>
                              <span>{track.title}</span>
                              <span className="ml-2 font-medium text-primary">
                                {track.progress}%
                                {track.completed ? ' · 완강' : ''}
                              </span>
                            </li>
                          ))}
                        </ul>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
      <section
        className={`${cardBox} min-w-0 overflow-hidden`}
        aria-labelledby="live-tracks-title"
      >
        <div className="p-5">
          <h2 id="live-tracks-title" className="font-semibold">
            강좌별 수강 현황
          </h2>
          <p className="mt-1 text-sm text-muted-foreground">
            기간 안에 처음 수강을 시작한 학습자 기준입니다. 활동 학습자 수와
            다를 수 있어요.
          </p>
        </div>
        {data.tracks.length === 0 ? (
          <p className="px-5 pb-8 text-sm text-muted-foreground">
            선택한 기간에 새로 시작한 강좌가 없어요.
          </p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[560px] text-sm">
              <caption className="sr-only">
                강좌별 수강 시작 인원, 완강 인원, 평균 진도
              </caption>
              <thead className="bg-muted/50 text-xs text-muted-foreground">
                <tr>
                  {['강좌', '수강 시작', '완강', '평균 진도'].map((title) => (
                    <th key={title} scope="col" className={cell}>
                      {title}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {data.tracks.map((track) => (
                  <tr
                    key={track.track_id}
                    className="border-t border-border/50"
                  >
                    <th scope="row" className={`${cell} font-medium`}>
                      {track.title}
                    </th>
                    <td className={cell}>{num(track.learners)}명</td>
                    <td className={cell}>{num(track.completed)}명</td>
                    <td className={cell}>
                      <div className="flex items-center gap-3">
                        <progress
                          aria-label={`${track.title} 평균 진도`}
                          value={track.average_progress}
                          max={100}
                          className="h-2 w-24 accent-primary"
                        />
                        <span>{track.average_progress.toFixed(1)}%</span>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </>
  );
}
