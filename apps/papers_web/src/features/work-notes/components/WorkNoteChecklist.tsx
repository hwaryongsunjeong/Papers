'use client';
import { useId } from 'react';
import { useAuthenticatedIdentity } from '@/features/auth/components/WorkspaceAuth';
import { useWorkNoteChecklist } from '../hooks/useWorkNoteChecklist';
import { CheckCheck, RotateCcw } from 'lucide-react';
import { Checkbox } from '@/components/ui/checkbox';
import type { WorkNote } from '../utils/notes';

export function WorkNoteChecklist({ note }: { note: WorkNote }) {
  const session = useAuthenticatedIdentity();
  return (
    <Checklist
      key={`${session?.user.id ?? 'preview'}-${note.slug}`}
      note={note}
    />
  );
}
function Checklist({ note }: { note: WorkNote }) {
  const model = useWorkNoteChecklist(note.slug);
  const { checked } = model;
  const id = useId();
  return (
    <section
      id="note-checklist"
      className="scroll-mt-6 rounded-2xl bg-[#f1f6f3] p-5 sm:p-6"
    >
      <header className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <h2 className="m-0 flex items-center gap-2 text-lg font-semibold">
          <CheckCheck size={19} className="text-[#347060]" aria-hidden />
          적용하기 전에, 한 번 더
        </h2>
        <span aria-live="polite" className="text-xs font-medium text-[#347060]">
          {model.loading
            ? '불러오는 중…'
            : model.error
              ? '저장 상태 확인 필요'
              : `${checked.length} / ${note.checklist.length} 확인`}
        </span>
      </header>
      {model.error && (
        <div role="alert" className="mb-3 text-sm text-destructive">
          {model.error}
          <button
            type="button"
            onClick={model.retry}
            disabled={model.saving}
            className="ml-2 underline"
          >
            다시 불러오기
          </button>
        </div>
      )}
      {model.saving && (
        <p role="status" className="mb-3 text-xs">
          저장 중…
        </p>
      )}
      <div className="space-y-2">
        {note.checklist.map((item, i) => (
          <label
            key={item.id}
            htmlFor={`${id}-${i}`}
            className="flex min-h-11 cursor-pointer items-start gap-3 rounded-xl bg-white/80 px-4 py-3 text-sm leading-relaxed hover:bg-white"
          >
            <Checkbox
              id={`${id}-${i}`}
              className="mt-0.5"
              checked={checked.includes(item.id)}
              disabled={model.disabled}
              onCheckedChange={(value) => model.set(item.id, value === true)}
            />
            {item.text}
          </label>
        ))}
      </div>
      <footer className="mt-4 flex min-h-8 flex-wrap items-center justify-between gap-3">
        <p className="text-xs text-[#526e60]">
          개인 점검용이며 문서의 검토 상태에는 영향을 주지 않습니다.
        </p>
        {checked.length > 0 && (
          <button
            type="button"
            onClick={model.reset}
            disabled={model.disabled}
            className="inline-flex min-h-9 items-center gap-1.5 rounded-lg px-2 text-xs font-medium text-[#347060] hover:bg-white focus-visible:outline-2 focus-visible:outline-primary"
          >
            <RotateCcw size={13} aria-hidden />
            다시 점검하기
          </button>
        )}
      </footer>
    </section>
  );
}
