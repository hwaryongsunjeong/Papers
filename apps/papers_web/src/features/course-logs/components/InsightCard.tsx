'use client';
import { useState } from 'react';
import {
  ChartNoAxesCombined,
  Check,
  ChevronDown,
  CircleHelp,
  ClipboardPlus,
  MessageSquareQuote,
  Lightbulb,
  ListChecks,
  TriangleAlert,
} from 'lucide-react';
import { Button } from '@/components/ui';
import { cn } from '@/lib/utils';
import type { EvidenceTarget, Insight } from '../utils/analysis';
import { ConfidenceBadge, tone } from './parts';

const targetMeta: Record<
  EvidenceTarget,
  { label: string; icon: typeof ChartNoAxesCombined; anchor: string }
> = {
  flow: { label: '학습 흐름', icon: ChartNoAxesCombined, anchor: '#flow' },
  quiz: { label: '퀴즈', icon: ListChecks, anchor: '#quiz' },
  reviews: { label: '후기', icon: MessageSquareQuote, anchor: '#reviews' },
};

const VISIBLE = 4;

/** 증상 → 근거 → 원인 가설 → 개선 제안 → 확신도 */
export function InsightCard({
  insight,
  rank,
  added,
  onAdd,
}: {
  insight: Insight;
  rank: number;
  added: boolean;
  onAdd: () => void;
}) {
  const [all, setAll] = useState(false);
  const evidence = all ? insight.evidence : insight.evidence.slice(0, VISIBLE);
  const hidden = insight.evidence.length - VISIBLE;
  return (
    <article
      className="relative min-w-0 overflow-hidden rounded-xl border border-border/60 bg-white"
      aria-labelledby={`${insight.id}-title`}
    >
      <span
        aria-hidden
        className="absolute inset-y-0 left-0 w-1"
        style={{ background: rank === 0 ? tone.bad : '#e2c7a8' }}
      />
      <div className="p-5 pl-6 max-[520px]:p-4 max-[520px]:pl-5">
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-xs font-semibold text-muted-foreground">
            개선 포인트 {rank + 1}
          </span>
          <ConfidenceBadge value={insight.confidence} />
        </div>
        <h3
          id={`${insight.id}-title`}
          className="m-0 mt-1.5 text-base font-bold leading-snug tracking-tight"
        >
          {insight.title}
        </h3>
        <p
          className="m-0 mt-1 flex items-start gap-1.5 text-[13px] font-medium"
          style={{ color: tone.bad }}
        >
          <TriangleAlert size={15} className="mt-0.5 shrink-0" />
          {insight.symptom}
        </p>

        <div className="mt-4 grid gap-4 @min-[860px]/analysis:grid-cols-[minmax(0,1.25fr)_minmax(0,1fr)]">
          <section aria-label="근거">
            <h4 className="m-0 mb-2 text-xs font-semibold text-muted-foreground">
              근거 {insight.evidence.length}개
            </h4>
            <ul className="m-0 grid list-none gap-1.5 p-0">
              {evidence.map((e) => {
                const meta = targetMeta[e.target];
                const Icon = meta.icon;
                return (
                  <li key={e.text}>
                    <a
                      href={meta.anchor}
                      className="group flex gap-2.5 rounded-lg bg-[#f7f7f9] px-3 py-2 text-[13px] text-foreground no-underline transition-colors hover:bg-[#f0f0f4]"
                    >
                      <Icon
                        size={15}
                        className="mt-0.5 shrink-0 text-muted-foreground"
                        aria-hidden
                      />
                      <span className="min-w-0 flex-1">
                        <span className="block leading-snug">{e.text}</span>
                        {e.quote && (
                          <q className="mt-1 block text-xs text-muted-foreground">
                            {e.quote}
                          </q>
                        )}
                      </span>
                      <span className="shrink-0 self-center text-[11px] text-muted-foreground opacity-0 transition-opacity group-hover:opacity-100 group-focus-visible:opacity-100">
                        {meta.label} 보기
                      </span>
                    </a>
                  </li>
                );
              })}
            </ul>
            {hidden > 0 && (
              <button
                type="button"
                onClick={() => setAll((v) => !v)}
                aria-expanded={all}
                className="mt-1.5 inline-flex items-center gap-1 rounded-md px-1.5 py-1 text-xs font-medium text-muted-foreground hover:text-foreground"
              >
                {all ? '접기' : `근거 ${hidden}개 더 보기`}
                <ChevronDown
                  size={13}
                  className={cn('transition-transform', all && 'rotate-180')}
                />
              </button>
            )}
          </section>

          <div className="grid content-start gap-4">
            <section>
              <h4 className="m-0 mb-1.5 flex items-center gap-1.5 text-xs font-semibold text-muted-foreground">
                <CircleHelp size={13} /> 원인 가설
              </h4>
              <p className="m-0 text-sm leading-relaxed">
                {insight.hypothesis}
              </p>
            </section>
            <section
              className="rounded-lg p-3.5"
              style={{ background: tone.goodSoft }}
            >
              <h4
                className="m-0 mb-2 flex items-center gap-1.5 text-xs font-semibold"
                style={{ color: tone.good }}
              >
                <Lightbulb size={13} /> 개선 제안
              </h4>
              <ol className="m-0 grid gap-1.5 pl-4 text-sm leading-relaxed">
                {insight.suggestions.map((s) => (
                  <li key={s}>{s}</li>
                ))}
              </ol>
            </section>
            <Button
              type="button"
              variant="outline"
              size="sm"
              className="justify-self-start"
              disabled={added}
              onClick={onAdd}
            >
              {added ? <Check size={14} /> : <ClipboardPlus size={14} />}
              {added ? '개선 기록에 추가됨' : '개선 기록에 추가'}
            </Button>
          </div>
        </div>
      </div>
    </article>
  );
}
