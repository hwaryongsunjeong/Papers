'use client';
import { cn } from '@/lib/utils';
import type { CourseLog } from '../types';
import { funnel, segmentRanges, timeLabel } from '../utils/analysis';
import { FunnelChart, WatchCurve } from './charts';
import { Panel, PanelTitle, SectionTitle, tone } from './parts';

/** 학습 흐름: 단계별 남은 비율 + 영상 시청 곡선 */
export function FlowSection({
  course,
  video,
  onVideo,
}: {
  course: CourseLog;
  video: string;
  onVideo: (id: string) => void;
}) {
  const stages = funnel(course);
  const videos = course.lessons.filter((l) => l.kind === 'video');
  const lesson = videos.find((l) => l.id === video) ?? videos[0];
  const log = course.videos.find((v) => v.lessonId === lesson?.id);
  const leaves = log ? segmentRanges(log.bins, 'leaves') : [];
  const rewinds = log ? segmentRanges(log.bins, 'rewinds') : [];
  return (
    <section id="flow" aria-labelledby="flow-title" className="scroll-mt-20">
      <SectionTitle id="flow-title" title="학습 흐름" />
      <div className="grid gap-4 @min-[960px]/analysis:grid-cols-[minmax(0,0.85fr)_minmax(0,1.35fr)]">
        <Panel>
          <PanelTitle
            title="단계별 남은 학생"
            meta="오른쪽: 앞 단계 대비 이탈"
          />
          <FunnelChart stages={stages} />
        </Panel>
        <Panel>
          <PanelTitle
            title="영상 시청 곡선"
            meta={
              lesson
                ? `${lesson.short} · ${timeLabel(lesson.seconds ?? 0)}`
                : undefined
            }
            action={
              <div
                role="tablist"
                aria-label="영상 선택"
                className="flex gap-0.5 rounded-lg bg-[#f3f3f6] p-0.5"
              >
                {videos.map((v) => (
                  <button
                    key={v.id}
                    type="button"
                    role="tab"
                    aria-selected={v.id === lesson?.id}
                    onClick={() => onVideo(v.id)}
                    className={cn(
                      'h-7 rounded-md px-3 text-xs font-semibold transition-colors',
                      v.id === lesson?.id
                        ? 'bg-white text-foreground shadow-sm'
                        : 'text-muted-foreground hover:text-foreground',
                    )}
                  >
                    {v.short}
                  </button>
                ))}
              </div>
            }
          />
          {lesson && log && (
            <>
              <WatchCurve
                bins={log.bins}
                seconds={lesson.seconds ?? log.bins.length * 30}
                leaves={leaves}
                rewinds={rewinds}
                title={`${lesson.short} 시청 곡선`}
              />
              <div className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-[11px] text-muted-foreground">
                <Legend color={tone.brand} label="시청 중" line />
                <Legend
                  color={tone.bad}
                  soft={tone.badSoft}
                  label="멈춤 몰림"
                />
                <Legend color={tone.warn} soft={tone.warnSoft} label="되감기" />
              </div>
            </>
          )}
        </Panel>
      </div>
    </section>
  );
}

function Legend({
  color,
  soft,
  label,
  line = false,
}: {
  color: string;
  soft?: string;
  label: string;
  line?: boolean;
}) {
  return (
    <span className="inline-flex items-center gap-1.5">
      <span
        aria-hidden
        className={line ? 'h-0.5 w-4 rounded-full' : 'size-3 rounded-sm border'}
        style={
          line
            ? { background: color }
            : { background: soft, borderColor: color }
        }
      />
      {label}
    </span>
  );
}
