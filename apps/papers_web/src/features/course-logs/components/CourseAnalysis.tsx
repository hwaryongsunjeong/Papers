'use client';
import { useAuthenticatedIdentity } from '@/features/auth/components/WorkspaceAuth';
import { ConnectedImprovements } from './ConnectedImprovements';
import Link from 'next/link';
import { useEffect, useMemo, useRef, useState } from 'react';
import { ChevronLeft, CircleCheckBig, FileText } from 'lucide-react';
import { PageTitle } from '@/components/common/PageTitle';
import { pageLayouts } from '@/components/common/pageLayouts';
import { Button } from '@/components/ui';
import { useEnter } from '@/lib/motion/use-enter';
import { cn } from '@/lib/utils';
import { courseLogs } from '../data/courseLogs';
import type { CourseLog, Improvement } from '../types';
import { buildInsights, type Insight } from '../utils/analysis';
import { PeriodChip } from './CourseLogList';
import { FlowSection } from './FlowSection';
import { ImprovementSection } from './ImprovementSection';
import { InsightCard } from './InsightCard';
import { SectionTitle, tone } from './parts';
import { SummaryCards } from './SummaryCards';
import { QuizSection } from './QuizSection';
import { ReportPreviewDialog } from './ReportPreviewDialog';
import { ReviewSection } from './ReviewSection';

const anchors = [
  ['summary', '요약'],
  ['flow', '학습 흐름'],
  ['quiz', '퀴즈'],
  ['reviews', '후기'],
  ['improvements', '개선 기록'],
] as const;
type Anchor = (typeof anchors)[number][0];

const today = () => {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
};

/** 과목 분석 상세 */
export function CourseAnalysis({ courseId }: { courseId: string }) {
  const session = useAuthenticatedIdentity();
  if (session) return <ConnectedImprovements courseId={courseId} />;
  const course = courseLogs.find((c) => c.id === courseId);
  if (!course) return <p>강좌를 찾을 수 없습니다.</p>;
  return <Analysis key={course.id} course={course} />;
}

function Analysis({ course }: { course: CourseLog }) {
  const root = useRef<HTMLDivElement>(null);
  useEnter(root, { y: 10, duration: 0.4 });
  const insights = useMemo(
    () => buildInsights(course, courseLogs).slice(0, 3),
    [course],
  );
  const [video, setVideo] = useState(
    insights.find((i) => i.lessonId?.startsWith('v'))?.lessonId ?? 'v1',
  );
  const [added, setAdded] = useState<Improvement[]>([]);
  const [reportOpen, setReportOpen] = useState(false);
  const active = useActiveAnchor();
  const improvements = useMemo(
    () => [...added, ...course.improvements],
    [added, course.improvements],
  );

  const addImprovement = (insight: Insight) =>
    setAdded((list) => [
      {
        id: `new-${insight.id}`,
        date: today(),
        lessonId: insight.lessonId,
        action: insight.suggestions[0],
        author: '나',
        status: '예정',
      },
      ...list,
    ]);

  const showConcept = (lessonId: string) => {
    setVideo(lessonId);
    document.getElementById('flow')?.scrollIntoView({ behavior: 'smooth' });
  };

  return (
    <div
      ref={root}
      data-workspace
      data-view="과목 분석"
      className={pageLayouts.courseAnalysis}
    >
      <header className="grid gap-4">
        <Link
          href="/departments/service/learning-logs/courses"
          className="inline-flex w-fit items-center gap-1 text-sm text-muted-foreground no-underline hover:text-foreground"
        >
          <ChevronLeft size={15} /> 강좌 로그
        </Link>
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div className="min-w-0">
            <div className="mb-2 flex flex-wrap items-center gap-1.5 text-xs">
              {[course.category, course.level].map((t) => (
                <span
                  key={t}
                  className="rounded-full bg-[#f3f3f6] px-2.5 py-1 font-medium text-muted-foreground"
                >
                  {t}
                </span>
              ))}
              <span className="ml-1 text-muted-foreground">
                {course.instructor}
              </span>
            </div>
            <PageTitle>{course.title}</PageTitle>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <PeriodChip />
            <Button onClick={() => setReportOpen(true)}>
              <FileText size={15} />
              분석 리포트 만들기
            </Button>
          </div>
        </div>
      </header>

      <nav
        aria-label="분석 영역"
        className="sticky top-[-24px] z-10 -my-3 flex gap-1 overflow-x-auto bg-background py-3 shadow-[0_0_0_100vmax_var(--pb-surface),0_1px_0_100vmax_var(--pb-border)] [clip-path:inset(0_-100vmax_-1px)] [scrollbar-width:none]! max-[681px]:top-[-20px]"
      >
        {anchors.map(([id, label]) => (
          <a
            key={id}
            href={`#${id}`}
            aria-current={active === id ? 'true' : undefined}
            className={cn(
              'shrink-0 rounded-full px-3.5 py-1.5 text-sm font-medium no-underline transition-colors',
              active === id
                ? 'bg-[#1f1f24] text-white'
                : 'text-muted-foreground hover:bg-[#f3f3f6] hover:text-foreground',
            )}
          >
            {label}
          </a>
        ))}
      </nav>

      <section
        id="summary"
        aria-labelledby="summary-title"
        className="grid scroll-mt-24 gap-5"
      >
        <h2 id="summary-title" className="sr-only">
          요약
        </h2>
        <SummaryCards course={course} all={courseLogs} />

        <div>
          <SectionTitle
            title="개선 포인트"
            meta={insights.length ? `${insights.length}개` : undefined}
          />
          {insights.length ? (
            <div className="grid gap-4">
              {insights.map((insight, i) => (
                <InsightCard
                  key={insight.id}
                  insight={insight}
                  rank={i}
                  added={added.some((a) => a.id === `new-${insight.id}`)}
                  onAdd={() => addImprovement(insight)}
                />
              ))}
            </div>
          ) : (
            <div
              className="flex items-start gap-3 rounded-xl p-5"
              style={{ background: tone.goodSoft }}
            >
              <CircleCheckBig
                size={20}
                style={{ color: tone.good }}
                className="mt-0.5 shrink-0"
              />
              <div>
                <p className="m-0 font-semibold">기준을 넘는 신호가 없어요</p>
                <p className="m-0 mt-1 text-sm text-muted-foreground">
                  완강률·단계 이탈·영상 구간·퀴즈 문항·후기 항목 모두 기준 안에
                  있어요. 지금처럼 운영해도 좋아요.
                </p>
              </div>
            </div>
          )}
        </div>
      </section>

      <FlowSection course={course} video={video} onVideo={setVideo} />
      <QuizSection course={course} onConcept={showConcept} />
      <ReviewSection course={course} />
      <ImprovementSection course={course} items={improvements} />

      <ReportPreviewDialog
        open={reportOpen}
        onOpenChange={setReportOpen}
        course={course}
        all={courseLogs}
        improvements={improvements}
      />
    </div>
  );
}

/** 화면 위쪽을 지난 마지막 영역을 이동 메뉴에서 강조한다. 끝까지 내리면 마지막 영역 */
function useActiveAnchor() {
  const [active, setActive] = useState<Anchor>('summary');
  useEffect(() => {
    const first = document.getElementById(anchors[0][0]);
    // 메인 영역이 스크롤된다. 없으면 창 스크롤을 쓴다.
    const scroller = first?.closest('main') ?? null;
    const target: HTMLElement | Window = scroller ?? window;
    const update = () => {
      const view = scroller?.getBoundingClientRect() ?? { top: 0 };
      const atBottom = scroller
        ? scroller.scrollTop + scroller.clientHeight >=
          scroller.scrollHeight - 4
        : window.innerHeight + window.scrollY >=
          document.documentElement.scrollHeight - 4;
      if (atBottom) return setActive(anchors.at(-1)![0]);
      let current: Anchor = anchors[0][0];
      for (const [id] of anchors) {
        const el = document.getElementById(id);
        if (el && el.getBoundingClientRect().top - view.top <= 140)
          current = id;
      }
      setActive(current);
    };
    update();
    target.addEventListener('scroll', update, { passive: true });
    return () => target.removeEventListener('scroll', update);
  }, []);
  return active;
}
