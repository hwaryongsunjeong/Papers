import { ArrowRight, ClipboardList } from 'lucide-react';
import type { CourseLog, Improvement } from '../types';
import { Panel, SectionTitle, formatDate, tone } from './parts';

/** 개선 기록: 한 일과 조치 전후 비교 */
export function ImprovementSection({
  course,
  items,
}: {
  course: CourseLog;
  items: Improvement[];
}) {
  const lesson = (id?: string) =>
    course.lessons.find((l) => l.id === id)?.short;
  return (
    <section
      id="improvements"
      aria-labelledby="improvements-title"
      className="scroll-mt-20"
    >
      <SectionTitle id="improvements-title" title="개선 기록" />
      <Panel>
        {items.length ? (
          <ol className="relative m-0 grid list-none gap-5 p-0 pl-5 before:absolute before:top-2 before:bottom-2 before:left-[5px] before:w-px before:bg-[#e7e7ea]">
            {items.map((item) => (
              <li key={item.id} className="relative">
                <span
                  aria-hidden
                  className="absolute top-1.5 -left-5 size-[11px] rounded-full border-2 border-white"
                  style={{
                    background: item.status === '완료' ? tone.good : '#c9c9d1',
                  }}
                />
                <div className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
                  <span className="tabular-nums">{formatDate(item.date)}</span>
                  <span
                    className="rounded-full px-2 py-0.5 font-semibold"
                    style={
                      item.status === '완료'
                        ? { background: tone.goodSoft, color: tone.good }
                        : { background: '#f0f1f4', color: '#62626b' }
                    }
                  >
                    {item.status}
                  </span>
                  {lesson(item.lessonId) && (
                    <span>{lesson(item.lessonId)}</span>
                  )}
                  <span>· {item.author}</span>
                </div>
                <p className="m-0 mt-1 text-sm font-medium">{item.action}</p>
                {item.effect ? (
                  <div className="mt-2 flex flex-wrap gap-2">
                    {item.effect.map((e) => (
                      <span
                        key={e.label}
                        className="inline-flex items-center gap-1.5 rounded-lg bg-[#f7f7f9] px-2.5 py-1.5 text-xs"
                      >
                        <span className="text-muted-foreground">{e.label}</span>
                        <span className="tabular-nums">
                          {e.before}
                          {e.unit}
                        </span>
                        <ArrowRight
                          size={12}
                          className="text-muted-foreground"
                        />
                        <strong
                          className="tabular-nums"
                          style={{
                            color: e.after >= e.before ? tone.good : tone.bad,
                          }}
                        >
                          {e.after}
                          {e.unit}
                        </strong>
                      </span>
                    ))}
                  </div>
                ) : (
                  <p className="m-0 mt-1.5 text-xs text-muted-foreground">
                    {item.status === '예정'
                      ? '조치가 끝나면 전후 비교가 여기에 표시돼요.'
                      : '수강생이 적어 효과 판단을 보류했어요.'}
                  </p>
                )}
              </li>
            ))}
          </ol>
        ) : (
          <div className="grid place-items-center gap-2 py-8 text-center text-sm text-muted-foreground">
            <ClipboardList size={26} />
            아직 개선 기록이 없어요.
          </div>
        )}
      </Panel>
    </section>
  );
}
