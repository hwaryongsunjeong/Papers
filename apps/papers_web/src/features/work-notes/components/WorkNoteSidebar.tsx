import Link from 'next/link';
import { ArrowRight } from 'lucide-react';
import { SkeletonState } from '@/components/common/LoadingState';
import type { PreviewIdentity } from '@/features/department/utils/identity';
import type { WorkNote } from '../utils/notes';
import type { NoteAction } from '../utils/navigation';

export function WorkNoteSidebar({
  note,
  identity,
  actions,
  ready,
}: {
  note: WorkNote;
  identity: PreviewIdentity;
  actions: NoteAction[];
  ready: boolean;
}) {
  return (
    <aside className="grid min-w-0 gap-5 @min-[520px]/note:@max-[900px]/note:grid-cols-2 @min-[900px]/note:sticky @min-[900px]/note:top-6 @min-[900px]/note:col-start-2 @min-[900px]/note:row-start-1">
      <nav aria-label="이 노트의 목차" className="rounded-2xl bg-[#f7f7f9] p-5">
        <h2 className="m-0 mb-3 text-sm font-semibold">이 노트에서</h2>
        <ol className="m-0 list-none space-y-1.5 p-0">
          {[
            ...note.sections.map((s, i) => ({
              id: `note-section-${i}`,
              title: s.title,
            })),
            { id: 'note-example', title: '작성 예시 살펴보기' },
            { id: 'note-checklist', title: '실무 체크리스트' },
          ].map((item, i) => (
            <li key={item.id}>
              <Link
                href={`#${item.id}`}
                className="flex min-h-9 items-start gap-2 rounded-lg py-2 text-xs leading-relaxed text-muted-foreground hover:text-primary focus-visible:outline-2 focus-visible:outline-primary"
              >
                <span className="tabular-nums text-primary/60">0{i + 1}</span>
                {item.title}
              </Link>
            </li>
          ))}
        </ol>
      </nav>
      <section
        data-note-actions
        className="rounded-2xl border border-[#ead8cc] bg-[#fffaf5] p-5"
      >
        <h2 className="m-0 text-sm font-semibold">이제 업무에 연결해 보세요</h2>
        <p className="mt-2 text-xs leading-relaxed text-muted-foreground">
          {identity.role === 'ADMIN'
            ? '확정된 보고에서 근거와 다음 질문을 확인하세요.'
            : '양식을 활용하거나 팀 문서에서 지금 할 일을 확인하세요.'}
        </p>
        {ready ? (
          <div className="mt-4 space-y-3">
            {actions.map((action, i) => (
              <Link
                key={action.href}
                href={action.href}
                className={`block rounded-xl p-3.5 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary ${i === 0 ? 'bg-primary text-white hover:bg-primary/90' : 'border border-border/80 bg-white text-foreground hover:border-primary/40'}`}
              >
                <span className="flex items-center justify-between gap-2 text-xs font-semibold">
                  {action.label}
                  <ArrowRight size={14} className="shrink-0" aria-hidden />
                </span>
                <span
                  className={`mt-2 block text-xs leading-relaxed ${i === 0 ? 'text-white/80' : 'text-muted-foreground'}`}
                >
                  {action.description}
                </span>
              </Link>
            ))}
          </div>
        ) : (
          <SkeletonState compact />
        )}
      </section>
    </aside>
  );
}
