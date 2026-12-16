'use client';
// 날짜를 누르면 캘린더 카드 오른쪽 옆에 열리는 그날 학습자 목록. 본문이 좁으면 아래에서 올라오는 패널.
import { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { X } from 'lucide-react';
import { Button } from '@/components/ui';
import { cn } from '@/lib/utils';
import { num, type LearningCalendar } from '../utils/format';
import { LearnerLink } from './LearnerLink';

export function DayPanel({
  day,
  cal,
  list,
  docked,
  onClose,
  onPickLearner,
}: {
  day: number;
  cal: LearningCalendar;
  /** null이면 학습자 기록을 불러오는 중 */
  list: readonly [string, number, number][] | null;
  /** true면 캘린더 카드 오른쪽 옆, false면 화면 아래에서 올라오는 패널(body에 그린다) */
  docked: boolean;
  onClose: () => void;
  onPickLearner: (id: string) => void;
}) {
  const [shown, setShown] = useState(10);
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !document.querySelector('[role="dialog"]'))
        onClose();
    };
    addEventListener('keydown', onKey);
    return () => removeEventListener('keydown', onKey);
  }, [onClose]);
  const events = list?.reduce((t, r) => t + r[1], 0) ?? 0;
  const done = list?.reduce((t, r) => t + r[2], 0) ?? 0;
  const panel = (
    <aside
      key={day}
      aria-label="날짜별 학습자"
      className={cn(
        'z-30 flex flex-col overflow-hidden rounded-[14px] border border-border bg-card break-keep shadow-[0_12px_40px_rgba(0,0,0,.18)]',
        docked
          ? 'absolute top-0 left-[calc(100%+12px)] max-h-[min(520px,calc(100dvh-40px))] w-80 text-xs'
          : 'fixed inset-x-3 bottom-3 max-h-[70dvh] text-[13px]',
      )}
    >
      <div className="flex items-start justify-between gap-2 border-b border-border px-3.5 py-3">
        <div>
          <h4 className="text-[13px] font-semibold">
            {cal.dayWithWeekday(day)} 학습한 학습자
          </h4>
          {list && (
            <p className="mt-0.5 text-[11px] text-muted-foreground">
              {num(list.length)}명 · 이벤트 {num(events)}건 · 완료한 콘텐츠{' '}
              {num(done)}개
            </p>
          )}
        </div>
        <Button
          variant="outline"
          size="icon-sm"
          onClick={onClose}
          aria-label="닫기"
        >
          <X />
        </Button>
      </div>
      <div className="flex-1 overflow-auto px-3.5 pt-2.5 pb-3.5">
        {!list ? (
          <p className="text-muted-foreground">
            학습자 기록을 불러오고 있어요…
          </p>
        ) : !list.length ? (
          <p className="text-muted-foreground">이 날 학습한 학습자가 없어요.</p>
        ) : (
          <>
            <table className="w-full tabular-nums">
              <thead>
                <tr className="border-b border-border text-[11px] text-muted-foreground">
                  <th className="py-2 text-left font-medium">학습자</th>
                  <th className="py-2 text-right font-medium">이벤트</th>
                  <th className="py-2 text-right font-medium">완료</th>
                </tr>
              </thead>
              <tbody>
                {list.slice(0, shown).map(([id, e, c]) => (
                  <tr key={id} className="border-b border-border last:border-0">
                    <td className="py-1">
                      <LearnerLink id={id} onPick={onPickLearner} />
                    </td>
                    <td className="py-1 text-right">{num(e)}</td>
                    <td className="py-1 text-right">{c ? num(c) : '–'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
            {list.length > shown && (
              <Button
                variant="outline"
                size="sm"
                className="mt-3 w-full"
                onClick={() => setShown((n) => n + 10)}
              >
                더 보기 (남은 {num(list.length - shown)}명)
              </Button>
            )}
            <p className="mt-3 text-muted-foreground">
              이벤트가 많은 순이에요. 강의·난이도·기기 필터와 상관없이 전체
              학습자 기준이고, 학습자 ID를 누르면 그 학습자의 화면으로 이동해요.
            </p>
          </>
        )}
      </div>
    </aside>
  );
  return docked ? panel : createPortal(panel, document.body);
}
