'use client';
import { homeClassNames } from "@/features/home/components/homeStyles";

import { WorkspaceDialog } from '@/features/workspace/components/WorkspaceDialog';
import { Button } from '@/components/ui';
import { eventKinds, type CalendarEvent } from '@/features/home/utils/calendarData';
import type { CalendarState } from '../hooks/useCalendar';
export function CalendarEventDialog(model: CalendarState) {
 const { product, busy, select, draft, setDraft, error, events, editable, persist } = model;
 return (
      <WorkspaceDialog
        open={!!draft}
        onOpenChange={(v) => {
          if (!v && !busy) setDraft(null);
        }}
        title="일정"
      >
        <form
          onSubmit={(e) => {
            e.preventDefault();
            void persist();
          }}
        >
          {draft && (
            <fieldset className={homeClassNames("calendarForm")} disabled={busy || !editable}>
              <label>
                제목
                <input
                  value={draft.title}
                  onChange={(e) =>
                    setDraft({ ...draft, title: e.target.value })
                  }
                />
              </label>
              <label>
                날짜
                <input
                  type="date"
                  required
                  value={draft.date}
                  onChange={(e) => setDraft({ ...draft, date: e.target.value })}
                />
              </label>
              <label>
                시간
                <input
                  type="time"
                  required
                  value={draft.time}
                  onChange={(e) => setDraft({ ...draft, time: e.target.value })}
                />
              </label>
              <label>
                유형
                <select
                  value={draft.kind}
                  onChange={(e) =>
                    setDraft({
                      ...draft,
                      kind: e.target.value as CalendarEvent['kind'],
                    })
                  }
                >
                  {Object.entries(eventKinds).map(([key, v]) => (
                    <option value={key} key={key}>
                      {v.name}
                    </option>
                  ))}
                </select>
              </label>
              <label>
                부서·대상
                {product ? (
                  <select
                    required
                    disabled={!!draft.version}
                    value={draft.spaceId ?? ''}
                    onChange={(e) =>
                      setDraft({ ...draft, spaceId: e.target.value })
                    }
                  >
                    <option value="">부서 선택</option>
                    {product.spaces.map((s) => (
                      <option key={s.id} value={s.id}>
                        {s.name}
                      </option>
                    ))}
                  </select>
                ) : (
                  <input
                    value={draft.space}
                    onChange={(e) =>
                      setDraft({ ...draft, space: e.target.value })
                    }
                  />
                )}
              </label>
              {error && <p role="alert">{error}</p>}
              <div>
                {events.some((e) => e.id === draft.id) && (
                  <Button
                    type="button"
                    variant="outline"
                    onClick={() => void persist(true)}
                  >
                    삭제
                  </Button>
                )}
                <Button type="submit">{busy ? '저장 중…' : '저장'}</Button>
              </div>
            </fieldset>
          )}
          {!editable && <p>일정 작성자 또는 관리자만 수정할 수 있어요.</p>}
        </form>
      </WorkspaceDialog>
 );
}
