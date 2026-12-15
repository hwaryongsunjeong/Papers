'use client';
import { useState, type ReactNode } from 'react';
import { MessageSquareOff, ThumbsDown, ThumbsUp } from 'lucide-react';
import { FormSelect } from '@/components/ui';
import type { Aspect, CourseLog, Polarity, Review } from '../types';
import {
  aspectLabels,
  aspectSummary,
  keywords,
  type Keyword,
} from '../utils/analysis';
import { AspectBars, ImpactMatrix, ImpactSummary } from './charts';
import {
  Panel,
  PanelTitle,
  SectionTitle,
  Stars,
  formatDate,
  tone,
} from './parts';

const polarityFilters = [
  ['all', '전체'],
  ['positive', '긍정'],
  ['negative', '부정'],
] as const;

/** 후기: 항목별 긍·부정, 자주 나온 표현, 별점 영향 × 만족도, 후기 목록 */
export function ReviewSection({ course }: { course: CourseLog }) {
  const stats = aspectSummary(course.reviews);
  const [polarity, setPolarity] = useState<'all' | Polarity>('all');
  const [aspect, setAspect] = useState<'all' | Aspect>('all');
  const list = course.reviews.filter((r) =>
    r.mentions.some(
      (m) =>
        (polarity === 'all' || m.polarity === polarity) &&
        (aspect === 'all' || m.aspect === aspect),
    ),
  );
  return (
    <section
      id="reviews"
      aria-labelledby="reviews-title"
      className="scroll-mt-20"
    >
      <SectionTitle
        id="reviews-title"
        title="후기"
        meta={`${course.reviews.length}건`}
      />
      <div className="grid gap-4 @min-[960px]/analysis:grid-cols-[minmax(0,0.95fr)_minmax(0,1.05fr)]">
        <Panel>
          <PanelTitle title="항목별 반응" />
          <AspectBars stats={stats} />
        </Panel>

        <Panel>
          <PanelTitle title="자주 나온 표현" />
          <div className="grid gap-4 min-[560px]:grid-cols-2">
            <KeywordList
              title="긍정"
              icon={<ThumbsUp size={12} />}
              color={tone.good}
              soft={tone.goodSoft}
              items={keywords(course.reviews, 'positive')}
            />
            <KeywordList
              title="부정"
              icon={<ThumbsDown size={12} />}
              color={tone.bad}
              soft={tone.badSoft}
              items={keywords(course.reviews, 'negative')}
            />
          </div>
        </Panel>

        <Panel>
          <PanelTitle
            title="별점 영향 × 만족도"
            meta="왼쪽 위 = 먼저 고칠 항목"
          />
          <ImpactMatrix stats={stats} />
          <ImpactSummary stats={stats} />
        </Panel>

        <Panel className="flex flex-col">
          <PanelTitle
            title="후기 목록"
            meta={`${list.length}건`}
            action={
              <div className="flex flex-wrap items-center gap-2">
                <div
                  role="radiogroup"
                  aria-label="긍정·부정"
                  className="flex gap-0.5 rounded-lg bg-[#f3f3f6] p-0.5"
                >
                  {polarityFilters.map(([value, label]) => (
                    <button
                      key={value}
                      type="button"
                      role="radio"
                      aria-checked={polarity === value}
                      onClick={() => setPolarity(value)}
                      className="h-7 rounded-md px-2.5 text-xs font-semibold text-muted-foreground transition-colors aria-checked:bg-white aria-checked:text-foreground aria-checked:shadow-sm"
                    >
                      {label}
                    </button>
                  ))}
                </div>
                <FormSelect
                  aria-label="항목"
                  value={aspect}
                  onValueChange={(v) => setAspect(v as 'all' | Aspect)}
                  className="h-8 w-[136px] text-xs"
                >
                  <option value="all">모든 항목</option>
                  {Object.entries(aspectLabels).map(([value, label]) => (
                    <option key={value} value={value}>
                      {label}
                    </option>
                  ))}
                </FormSelect>
              </div>
            }
          />
          {/* relative: 목록 안 sr-only(absolute)가 스크롤 영역 밖으로 빠져 페이지 전체 스크롤을 만들지 않게 한다 */}
          <ul className="relative m-0 -mr-2 grid min-h-[320px] flex-1 basis-0 list-none content-start gap-2 overflow-y-auto p-0 pr-2">
            {list.map((review) => (
              <ReviewItem key={review.id} review={review} />
            ))}
            {!list.length && (
              <li className="grid place-items-center gap-2 rounded-xl bg-[#f7f7f9] px-3 py-10 text-center text-xs text-muted-foreground">
                <MessageSquareOff size={20} />
                조건에 맞는 후기가 없어요.
              </li>
            )}
          </ul>
        </Panel>
      </div>
    </section>
  );
}

function KeywordList({
  title,
  icon,
  color,
  soft,
  items,
}: {
  title: string;
  icon: ReactNode;
  color: string;
  soft: string;
  items: Keyword[];
}) {
  return (
    <div className="min-w-0">
      <p
        className="m-0 mb-3 flex items-center gap-1.5 text-xs font-semibold"
        style={{ color }}
      >
        <span
          className="grid size-5 place-items-center rounded-full"
          style={{ background: soft }}
        >
          {icon}
        </span>
        {title} 표현
      </p>
      <ol className="m-0 grid list-none gap-2 p-0">
        {items.map((k, i) => (
          <li
            key={k.keyword}
            className="rounded-lg border border-border/60 px-3 py-2.5"
          >
            <div className="flex items-center gap-2">
              <span
                className="grid size-5 shrink-0 place-items-center rounded-md text-[11px] font-bold tabular-nums"
                style={{ background: soft, color }}
              >
                {i + 1}
              </span>
              <span className="min-w-0 flex-1 truncate text-sm font-semibold">
                {k.keyword}
              </span>
              <span className="shrink-0 text-[11px] font-semibold tabular-nums text-muted-foreground">
                {k.count}회
              </span>
            </div>
            <q
              className="mt-2 block border-l-2 pl-2 text-xs leading-relaxed text-[#55555e] [quotes:none]"
              style={{ borderColor: soft }}
            >
              {k.evidence}
            </q>
          </li>
        ))}
        {!items.length && (
          <li className="rounded-xl bg-[#f7f7f9] px-3.5 py-3 text-xs text-muted-foreground">
            {title} 표현이 없어요.
          </li>
        )}
      </ol>
    </div>
  );
}

/** 후기 원문에서 분석된 표현을 긍·부정 색으로 표시한다 */
function highlight(review: Review) {
  const parts: ReactNode[] = [];
  let rest = review.text;
  let key = 0;
  while (rest) {
    const hit = review.mentions
      .map((m) => ({ m, at: rest.indexOf(m.keyword) }))
      .filter((h) => h.at >= 0)
      .sort((a, b) => a.at - b.at)[0];
    if (!hit) {
      parts.push(rest);
      break;
    }
    if (hit.at) parts.push(rest.slice(0, hit.at));
    const positive = hit.m.polarity === 'positive';
    parts.push(
      <mark
        key={key++}
        className="rounded-[4px] px-1 py-px font-medium"
        style={{
          background: positive ? tone.goodSoft : tone.badSoft,
          color: positive ? tone.good : tone.bad,
        }}
      >
        {hit.m.keyword}
      </mark>,
    );
    rest = rest.slice(hit.at + hit.m.keyword.length);
  }
  return parts;
}

function ReviewItem({ review }: { review: Review }) {
  return (
    <li className="rounded-lg border border-border/60 px-3.5 py-3 transition-colors hover:border-border">
      <div className="flex items-center gap-2 text-[11px]">
        <Stars value={review.rating} size={12} />
        <span className="font-semibold tabular-nums">{review.rating}.0</span>
        <span
          className="rounded-full px-2 py-0.5 font-semibold"
          style={
            review.completed
              ? { background: '#f0f1f4', color: '#62626b' }
              : { background: tone.badSoft, color: tone.bad }
          }
        >
          {review.completed ? '완강' : '이탈'}
        </span>
        <span className="ml-auto tabular-nums text-muted-foreground">
          {formatDate(review.date)}
        </span>
      </div>
      <p className="m-0 mt-2 text-[13px] leading-6 text-[#2a2a30]">
        {highlight(review)}
      </p>
      <div className="mt-2 flex flex-wrap gap-1.5">
        {review.mentions.map((m) => {
          const positive = m.polarity === 'positive';
          return (
            <span
              key={`${m.aspect}-${m.keyword}`}
              className="inline-flex items-center gap-1 rounded-full bg-[#f5f5f7] px-2 py-0.5 text-[11px] text-[#55555e]"
            >
              <span
                aria-hidden
                className="size-1.5 rounded-full"
                style={{ background: positive ? tone.good : tone.bad }}
              />
              {aspectLabels[m.aspect]}
              <span className="sr-only">{positive ? ' 긍정' : ' 부정'}</span>
            </span>
          );
        })}
      </div>
    </li>
  );
}
