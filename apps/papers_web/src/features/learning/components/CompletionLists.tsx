'use client';
// 완료한 학습자 · 완료 직전 학습자 목록(탭) + 데이터 품질 줄.
import { useState } from 'react';
import { Button } from '@/components/ui';
import { cn } from '@/lib/utils';
import { LEVEL_NAMES, num, pct } from '../utils/format';
import {
  ChartCard,
  EmptyNote,
  InfoIcon,
  Segmented,
  cardBox,
} from './ChartCard';
import { LearnerLink } from './LearnerLink';

type Tab = 'done' | 'near';
const th =
  'h-9 border-b border-border px-2.5 text-left text-xs font-medium text-muted-foreground';
const td = 'px-2.5 py-2 text-[13px] whitespace-nowrap';
// 5줄이 다 보이고(머리줄 포함 268px, 줄 사이 2px 포함 한 줄 46px)
// 다음 줄은 12px만 보여 스크롤할 수 있음을 알린다(12/18 사용자 결정,
// 전에는 400px로 약 8줄)
const scroller =
  'max-h-[282px] overflow-auto [&_thead_th]:sticky [&_thead_th]:top-0 [&_thead_th]:z-[1] [&_thead_th]:bg-card';
// 좁은 화면(681px 미만)에서는 칸 여백을 10px→6px로 줄이고, 리포트 칸을
// 표 오른쪽 끝에 붙여 옆으로 밀지 않아도 보이게 한다(12/21 사용자 결정)
const narrowTable =
  'max-[681px]:[&_:is(th,td)]:px-1.5 max-[681px]:[&_tr>:last-child]:sticky max-[681px]:[&_tr>:last-child]:right-0 max-[681px]:[&_tr>:last-child]:bg-card max-[681px]:[&_tr>:last-child]:shadow-[-8px_0_8px_-8px_rgb(0_0_0/0.18)]';

export function ProgressBar({ value }: { value: number }) {
  return (
    <span className="inline-flex items-center gap-2">
      <span className="block h-1.5 w-[72px] overflow-hidden rounded-[3px] bg-muted">
        <i
          className="block h-full rounded-[3px] bg-primary"
          style={{ width: `${Math.min(100, value)}%` }}
        />
      </span>
      {value.toFixed(1)}%
    </span>
  );
}

export function CompletionListsCard({
  desc,
  completed,
  near,
  tracks,
  dayLabel,
  onPickLearner,
  onReport,
  live = false,
}: {
  desc: string;
  /** null이면 학습자 기록을 불러오는 중 */
  completed: { id: string; done: number; started: number }[] | null;
  near: {
    learner: string;
    content: string;
    track: number;
    level?: number;
    progress: number;
    lastDay: number;
  }[];
  tracks: readonly string[];
  dayLabel: (off: number) => string;
  onPickLearner: (id: string) => void;
  onReport?: (id: string) => void;
  live?: boolean;
}) {
  const [tab, setTab] = useState<Tab>('done');
  const report = (id: string) =>
    onReport && (
      <Button variant="outline" size="xs" onClick={() => onReport(id)}>
        리포트
      </Button>
    );
  // 표 아래는 다른 카드의 차트→설명 간격(14px)과 맞추고, 아래 설명 줄은
  // 4px만 띄워 한 묶음으로 보이게 한다(12/18 사용자 결정)
  const count = (n: number, unit: string, order: string) => (
    <p className="pt-3.5 text-[13px] text-muted-foreground">
      {num(n)}
      {unit} · {order}
      {/* 한 번에 5줄이 보여서 5개 넘을 때만 스크롤 안내 */}
      {n > 5 ? ' · 목록 안에서 스크롤해 모두 볼 수 있어요' : ''}
    </p>
  );
  return (
    <ChartCard
      id="lists"
      span={12}
      title="완료한 학습자 · 완료 직전 학습자"
      desc={desc}
    >
      <div>
        <Segmented<Tab>
          label="학습자 목록 선택"
          value={tab}
          options={[
            ['done', '완료한 학습자'],
            ['near', '완료 직전 학습자'],
          ]}
          onChange={setTab}
        />
      </div>
      {tab === 'near' ? (
        near.length ? (
          <div>
            <div className={cn(scroller, 'overflow-x-auto', narrowTable)}>
              <table className="w-full tabular-nums">
                <thead>
                  <tr>
                    {[
                      '학습자',
                      '콘텐츠',
                      live ? '강의' : '강의 · 난이도',
                      '최고 진도',
                      '마지막 학습',
                      '',
                    ].map((h) => (
                      <th key={h} className={th}>
                        {h}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {near.map((n) => (
                    <tr
                      key={JSON.stringify([n.learner, n.track, n.content])}
                      className="border-b border-border last:border-0 hover:bg-muted/70"
                    >
                      <td className={td}>
                        <LearnerLink id={n.learner} onPick={onPickLearner} />
                      </td>
                      <td className={td}>{n.content}</td>
                      <td className={td}>
                        {tracks[n.track]}
                        {n.level !== undefined && (
                          <> · {LEVEL_NAMES[n.level]}</>
                        )}
                      </td>
                      <td className={td}>
                        <ProgressBar value={n.progress} />
                      </td>
                      <td className={td}>{dayLabel(n.lastDay).slice(5)}</td>
                      <td className={cn(td, 'text-right')}>
                        {report(n.learner)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            {count(near.length, '건', '진도 높은 순')}
            <p className="pt-1 text-[13px] text-muted-foreground">
              진도 80% 이상에서 멈춘 학습이에요.
            </p>
          </div>
        ) : (
          <EmptyNote>이 범위에는 완료 직전 학습이 없어요.</EmptyNote>
        )
      ) : !completed ? (
        <EmptyNote>학습자 기록을 불러오고 있어요…</EmptyNote>
      ) : completed.length ? (
        <div>
          <div className={cn(scroller, 'overflow-x-auto', narrowTable)}>
            <table className="w-full tabular-nums">
              <thead>
                <tr>
                  <th className={th}>학습자</th>
                  {['완료', '시작', '완료율', ''].map((h) => (
                    <th key={h} className={cn(th, 'text-right')}>
                      {h}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {completed.map((r) => (
                  <tr
                    key={r.id}
                    className="border-b border-border last:border-0 hover:bg-muted/70"
                  >
                    <td className={td}>
                      <LearnerLink id={r.id} onPick={onPickLearner} />
                    </td>
                    <td className={cn(td, 'text-right')}>{r.done}개</td>
                    <td className={cn(td, 'text-right')}>{r.started}개</td>
                    <td className={cn(td, 'text-right')}>
                      {Math.round((r.done / r.started) * 100)}%
                    </td>
                    <td className={cn(td, 'text-right')}>{report(r.id)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          {count(completed.length, '명', '완료 많은 순')}
          <p className="pt-1 text-[13px] text-muted-foreground">
            선택한 기간에 콘텐츠를 1개 이상 완료한 학습자예요.
          </p>
        </div>
      ) : (
        <EmptyNote>이 범위에는 완료한 학습자가 없어요.</EmptyNote>
      )}
    </ChartCard>
  );
}

export function DataQualityCard({
  items,
  tip,
}: {
  items: { label: string; value: number; share: number | null }[];
  tip: string;
}) {
  return (
    <section
      aria-labelledby="ld-quality"
      className={cn(
        cardBox,
        'flex flex-wrap items-center gap-x-6 gap-y-3 px-5 py-3.5 @min-[1000px]/learning:col-span-12',
      )}
    >
      <h3
        id="ld-quality"
        className="flex items-center gap-2 text-[15px] font-semibold whitespace-nowrap"
      >
        데이터 품질
        <InfoIcon tip={tip} />
      </h3>
      <div className="flex flex-[1_1_560px] flex-wrap gap-2">
        {items.map((q) => (
          <div
            key={q.label}
            // 칸 바탕은 아주 옅은 회색(12/17 사용자 요청)
            className="flex flex-auto items-baseline justify-center gap-1.5 rounded-[10px] bg-[#fafafb] px-3 py-2 whitespace-nowrap"
          >
            <small className="text-xs text-muted-foreground">{q.label}</small>
            <b className="text-base font-bold tracking-[-0.02em] tabular-nums">
              {num(q.value)}
            </b>
            <span
              className={
                q.value
                  ? 'text-xs font-semibold text-orange-800'
                  : 'text-xs font-medium text-muted-foreground'
              }
            >
              {q.share == null ? '' : pct(q.share)}
            </span>
          </div>
        ))}
      </div>
    </section>
  );
}
