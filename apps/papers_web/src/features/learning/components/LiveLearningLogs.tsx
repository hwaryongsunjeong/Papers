'use client';
import { useState } from 'react';
import { useInfiniteQuery } from '@tanstack/react-query';
import type { LearningLogRecord } from '@papers/schemas';
import { Button } from '@/components/ui';
import { learningLogsV2Options } from '../api/dashboard-v2';
import { eventLabels, kstTime, todayRange } from '../utils/live-format';
import { cardBox } from './ChartCard';
import { LiveLearningError } from './LiveLearningState';

export function LiveLearningLogs({
  principal,
  period,
  userId,
  track,
  device,
}: {
  principal: string;
  period: { from: string; to: string };
  userId?: string;
  track?: string;
  device?: string;
}) {
  const [today, setToday] = useState<ReturnType<typeof todayRange> | null>(
    null,
  );
  const [event, setEvent] = useState<LearningLogRecord['event_name'] | ''>('');
  const query = useInfiniteQuery(
    learningLogsV2Options(principal, {
      from: (today ?? period).from,
      to: (today ?? period).to,
      user_id: userId,
      track_id: track || undefined,
      event_name: event || undefined,
      limit: 50,
    }),
  );
  const pageRows = Array.from(
    new Map(
      query.data?.pages
        .flatMap((page) => page.items)
        .map((row) => [row.log_id, row]),
    ).values(),
  );
  const rows = device
    ? pageRows.filter((row) => row.device_os === device)
    : pageRows;
  return (
    <section
      className={`${cardBox} min-w-0 overflow-hidden`}
      aria-labelledby="live-logs-title"
    >
      <div className="space-y-3 p-5">
        <h2 id="live-logs-title" className="font-semibold">
          원본 학습 로그
        </h2>
        <p className="text-sm text-muted-foreground">
          {today
            ? '오늘 수신한 기록입니다. 다음 일일 집계에 반영돼요.'
            : '집계 기간의 수신 기록입니다. 집계 후 늦게 도착한 기록은 집계 수치와 다를 수 있어요.'}
        </p>
        <div className="flex flex-wrap gap-3">
          <label className="flex flex-col gap-1 text-sm">
            로그 기간
            <select
              className="min-h-11 rounded-lg border border-border bg-card px-3"
              value={today ? 'today' : 'snapshot'}
              onChange={(e) =>
                setToday(e.target.value === 'today' ? todayRange() : null)
              }
            >
              <option value="snapshot">집계 기간</option>
              <option value="today">오늘</option>
            </select>
          </label>
          <label className="flex flex-col gap-1 text-sm">
            이벤트
            <select
              className="min-h-11 rounded-lg border border-border bg-card px-3"
              value={event}
              onChange={(e) => setEvent(e.target.value as typeof event)}
            >
              <option value="">전체 이벤트</option>
              {Object.entries(eventLabels).map(([value, label]) => (
                <option key={value} value={value}>
                  {label}
                </option>
              ))}
            </select>
          </label>
          <Button
            className="self-end"
            variant="outline"
            disabled={query.isFetching}
            onClick={() => {
              if (today) setToday(todayRange());
              else void query.refetch();
            }}
          >
            로그 새로고침
          </Button>
        </div>
      </div>
      {query.isError && (
        <LiveLearningError
          error={query.error}
          retrying={query.isFetching}
          onRetry={() => {
            if (query.isFetchNextPageError) void query.fetchNextPage();
            else void query.refetch();
          }}
        />
      )}
      {query.isPending ? (
        <p role="status" className="px-5 pb-6">
          로그를 불러오고 있어요…
        </p>
      ) : !query.isError && rows.length === 0 ? (
        <p className="px-5 pb-6 text-muted-foreground">
          {query.hasNextPage
            ? '현재 페이지에는 해당 기록이 없어요. 다음 페이지를 불러와 주세요.'
            : '선택한 범위에 학습 로그가 없어요.'}
        </p>
      ) : (
        rows.length > 0 && (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[720px] text-sm">
              <caption className="sr-only">
                학습 원본 이벤트, 최신 기록 순
              </caption>
              <thead className="bg-muted/50">
                <tr>
                  {[
                    '발생 시각 (한국)',
                    '학습자',
                    '콘텐츠',
                    '이벤트',
                    '진도',
                    '점수',
                  ].map((name) => (
                    <th key={name} scope="col" className="px-4 py-3 text-left">
                      {name}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {rows.map((row) => (
                  <tr key={row.log_id} className="border-t border-border/50">
                    {[
                      kstTime(row.event_time),
                      row.user_id,
                      row.content_id,
                      eventLabels[row.event_name],
                      `${row.progress_status}%`,
                      row.score === null ? '—' : `${row.score}점`,
                    ].map((value, i) => (
                      <td key={i} className="px-4 py-3">
                        {value}
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )
      )}
      <div className="flex items-center justify-between p-5">
        <span className="text-xs text-muted-foreground">
          {rows.length}건 표시
        </span>
        {query.hasNextPage && (
          <Button
            variant="outline"
            disabled={query.isFetching}
            onClick={() => void query.fetchNextPage()}
          >
            {query.isFetchingNextPage ? '불러오는 중…' : '더 불러오기'}
          </Button>
        )}
      </div>
    </section>
  );
}
