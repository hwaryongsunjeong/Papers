'use client';
import type { Dispatch, SetStateAction } from 'react';
import { ColorField } from '@/components/ui/color-field';
import { CalendarDays } from 'lucide-react';
import {
  Button,
  Input,
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  FormSelect,
} from '@/components/ui';
import type { CalendarState } from '../hooks/useCalendar';
import {
  builtInCalendarIds,
  scopeText,
  type CalendarScope,
  type LocalCalendar,
} from '../utils/localCalendars';
import type { useStored } from '@/features/workspace/hooks/useStored';
type Props = {
  model: CalendarState;
  calendarDraft: LocalCalendar | null;
  setCalendarDraft: Dispatch<SetStateAction<LocalCalendar | null>>;
  calendars: LocalCalendar[];
  setCalendars: ReturnType<typeof useStored<LocalCalendar[]>>[1];
  calendarError: string;
  setCalendarError: Dispatch<SetStateAction<string>>;
};
export function CalendarSettingsDialog({
  model,
  calendarDraft,
  setCalendarDraft,
  calendars,
  setCalendars,
  calendarError,
  setCalendarError,
}: Props) {
  return (
    <Dialog
      open={!!calendarDraft}
      onOpenChange={(open) => {
        if (!open && !model.busy) setCalendarDraft(null);
      }}
    >
      <DialogContent aria-describedby={undefined} className="sm:max-w-sm">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <CalendarDays size={20} />
            캘린더 설정
          </DialogTitle>
        </DialogHeader>
        {calendarDraft && (
          <form
            className="space-y-4"
            onSubmit={async (e) => {
              e.preventDefault();
              const name = calendarDraft.name.trim();
              if (!name) {
                setCalendarError('이름을 입력해 주세요.');
                return;
              }
              if (
                calendars.some(
                  (c) => c.id !== calendarDraft.id && c.name === name,
                )
              ) {
                setCalendarError('이미 사용 중인 이름이에요.');
                return;
              }
              if (model.remote) {
                try {
                  await model.persistCalendar({ ...calendarDraft, name });
                  setCalendarDraft(null);
                } catch (e) {
                  setCalendarError(
                    e instanceof Error ? e.message : '저장하지 못했어요.',
                  );
                }
                return;
              }
              if (
                setCalendars((c) => [
                  ...c.filter((v) => v.id !== calendarDraft.id),
                  { ...calendarDraft, name },
                ])
              )
                setCalendarDraft(null);
              else setCalendarError('캘린더를 저장하지 못했어요.');
            }}
          >
            <fieldset
              disabled={model.busy}
              className="m-0 space-y-4 border-0 p-0"
            >
              <label className="grid gap-2 text-xs">
                이름
                <Input
                  autoFocus
                  required
                  maxLength={40}
                  value={calendarDraft.name}
                  onChange={(e) =>
                    setCalendarDraft({
                      ...calendarDraft,
                      name: e.target.value,
                    })
                  }
                />
              </label>
              <ColorField
                value={calendarDraft.color}
                onChange={(color) =>
                  setCalendarDraft({ ...calendarDraft, color })
                }
              />
              {/* 공개 범위는 만들 때만 고른다. 바꾸면 이미 있는 일정이 몰래 공개되거나 숨겨진다. */}
              {calendars.some((c) => c.id === calendarDraft.id) ? (
                <p className="grid gap-1 text-xs">
                  공개 범위
                  <span className="text-muted-foreground">
                    {scopeText[calendarDraft.scope].name} ·{' '}
                    {scopeText[calendarDraft.scope].hint} 만든 뒤에는 바꿀 수
                    없어요.
                  </span>
                </p>
              ) : (
                <label className="grid gap-2 text-xs">
                  공개 범위
                  <FormSelect
                    value={calendarDraft.scope}
                    onValueChange={(scope) =>
                      setCalendarDraft({
                        ...calendarDraft,
                        scope: scope as CalendarScope,
                      })
                    }
                  >
                    {model.session?.user.role !== 'ADMIN' && (
                      <option value="team">
                        팀 공유 — 팀원 모두 볼 수 있어요
                      </option>
                    )}
                    <option value="personal">
                      나만 보기 — 나만 볼 수 있어요
                    </option>
                  </FormSelect>
                </label>
              )}
              {calendarError && (
                <p role="alert" className="text-xs text-destructive">
                  {calendarError}
                </p>
              )}
              <div className="flex justify-end gap-2">
                {!calendarDraft.builtIn &&
                  !builtInCalendarIds.includes(calendarDraft.id) &&
                  calendars.some((c) => c.id === calendarDraft.id) && (
                    <Button
                      type="button"
                      variant="ghost"
                      className="mr-auto text-destructive"
                      onClick={async () => {
                        if (model.remote) {
                          try {
                            await model.persistCalendar(calendarDraft, true);
                            setCalendarDraft(null);
                          } catch (e) {
                            setCalendarError(
                              e instanceof Error
                                ? e.message
                                : '삭제하지 못했어요.',
                            );
                          }
                          return;
                        }
                        if (
                          model.events.some(
                            (e) => e.calendarId === calendarDraft.id,
                          )
                        ) {
                          setCalendarError(
                            '일정을 다른 캘린더로 옮긴 뒤 삭제해 주세요.',
                          );
                          return;
                        }
                        if (
                          setCalendars((c) =>
                            c.filter((v) => v.id !== calendarDraft.id),
                          )
                        )
                          setCalendarDraft(null);
                      }}
                    >
                      삭제
                    </Button>
                  )}
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => setCalendarDraft(null)}
                >
                  취소
                </Button>
                <Button type="submit">저장</Button>
              </div>
            </fieldset>
          </form>
        )}
      </DialogContent>
    </Dialog>
  );
}
