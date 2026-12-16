'use client';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  Button,
  Input,
  Textarea,
  FormSelect,
  Switch,
} from '@/components/ui';
import { dateKey, eventKinds, type CalendarEvent } from '../utils/calendarData';
import {
  eventEnd,
  eventStart,
  conflictingEvents,
  nextAvailable,
  dayMs,
} from '../utils/calendarLayout';
import type { CalendarState } from '../hooks/useCalendar';
import { CalendarDateField } from './CalendarDateField';
import {
  eventScope,
  initialCalendars,
  scopeText,
  type LocalCalendar,
} from '../utils/localCalendars';
export function CalendarEventDialog(
  model: CalendarState & { calendars?: LocalCalendar[] },
) {
  const { product, busy, draft, setDraft, error, events, editable, persist } =
    model;
  const calendars = model.calendars ?? initialCalendars;
  const patch = (v: Partial<CalendarEvent>) =>
    draft && setDraft({ ...draft, ...v });
  const end = draft ? eventEnd(draft) : new Date();
  const endDate = draft?.allDay ? new Date(end.getTime() - 1) : end;
  const changeEnd = (date: string, time: string) => {
    if (!draft) return;
    const finish = new Date(`${date}T${draft.allDay ? '00:00' : time}`);
    if (draft.allDay) finish.setDate(finish.getDate() + 1);
    patch({ durationMs: finish.getTime() - eventStart(draft).getTime() });
  };
  const conflicts = draft && !product ? conflictingEvents(draft, events) : [];
  return (
    <Dialog
      open={!!draft}
      onOpenChange={(v) => {
        if (!v && !busy) setDraft(null);
      }}
    >
      <DialogContent
        aria-describedby={undefined}
        className="flex h-[min(850px,90dvh)] flex-col overflow-hidden p-6 sm:max-w-xl"
      >
        <DialogHeader className="shrink-0">
          <DialogTitle className="text-2xl">
            {draft?.version || events.some((e) => e.id === draft?.id)
              ? '일정 수정'
              : '새 일정'}
          </DialogTitle>
        </DialogHeader>
        {draft && (
          <form
            className="flex min-h-0 flex-1 flex-col"
            onSubmit={(e) => {
              e.preventDefault();
              void persist();
            }}
          >
            <fieldset
              disabled={busy || !editable}
              className="m-0 min-h-0 min-w-0 flex-1 overflow-y-auto border-0 p-0 pr-1 pb-4"
            >
              <div className="space-y-4">
                <label className="grid gap-2 text-xs font-medium">
                  제목
                  <Input
                    required
                    autoFocus
                    maxLength={300}
                    value={draft.title}
                    onChange={(e) => patch({ title: e.target.value })}
                    placeholder="일정 제목을 입력하세요"
                  />
                </label>
                {!product && (
                  <label className="grid gap-2 text-xs font-medium">
                    설명
                    <Textarea
                      className="min-h-20"
                      value={draft.description ?? ''}
                      onChange={(e) => patch({ description: e.target.value })}
                      placeholder="안건과 준비할 내용을 기록하세요"
                    />
                  </label>
                )}
                <div className="grid grid-cols-2 gap-4">
                  <div className="grid gap-2">
                    <span className="text-xs font-medium">시작</span>
                    <CalendarDateField
                      label="시작 날짜"
                      value={draft.date}
                      onChange={(date) => patch({ date })}
                    />
                    <Input
                      aria-label="시작 시간"
                      type="time"
                      required
                      disabled={draft.allDay}
                      value={draft.time}
                      onChange={(e) => patch({ time: e.target.value })}
                    />
                  </div>
                  <div className="grid gap-2">
                    <span className="text-xs font-medium">종료</span>
                    <CalendarDateField
                      label="종료 날짜"
                      value={
                        Number.isFinite(endDate.getTime())
                          ? dateKey(endDate)
                          : draft.date
                      }
                      onChange={(date) =>
                        changeEnd(
                          date,
                          Number.isFinite(end.getTime())
                            ? `${String(end.getHours()).padStart(2, '0')}:${String(end.getMinutes()).padStart(2, '0')}`
                            : '10:00',
                        )
                      }
                    />
                    <Input
                      type="time"
                      aria-label="종료 시간"
                      required
                      disabled={draft.allDay}
                      value={
                        Number.isFinite(end.getTime())
                          ? `${String(end.getHours()).padStart(2, '0')}:${String(end.getMinutes()).padStart(2, '0')}`
                          : '10:00'
                      }
                      onChange={(e) => changeEnd(dateKey(end), e.target.value)}
                    />
                  </div>
                </div>
                {!product && (
                  <label className="flex items-center gap-2 text-xs">
                    <Switch
                      size="sm"
                      checked={!!draft.allDay}
                      onCheckedChange={(allDay) =>
                        patch({
                          allDay,
                          time: allDay ? '00:00' : '09:00',
                          durationMs: allDay ? dayMs : 3600000,
                        })
                      }
                    />
                    종일
                  </label>
                )}
                <div className="grid grid-cols-2 gap-4">
                  <label className="grid gap-2 text-xs font-medium">
                    {product ? '부서' : '캘린더'}
                    {product ? (
                      <FormSelect
                        aria-label="부서"
                        required
                        disabled={!!draft.version}
                        value={draft.spaceId ?? ''}
                        onValueChange={(spaceId) => patch({ spaceId })}
                      >
                        <option value="">부서 선택</option>
                        {product.spaces.map((s) => (
                          <option key={s.id} value={s.id}>
                            {s.name}
                          </option>
                        ))}
                      </FormSelect>
                    ) : (
                      <FormSelect
                        aria-label="캘린더"
                        value={draft.calendarId ?? 'personal'}
                        onValueChange={(calendarId) =>
                          patch({
                            calendarId,
                            space:
                              calendars.find((c) => c.id === calendarId)
                                ?.name ?? '',
                          })
                        }
                      >
                        {calendars.map((c) => (
                          <option key={c.id} value={c.id}>
                            {c.name}
                          </option>
                        ))}
                      </FormSelect>
                    )}
                    <span className="font-normal text-muted-foreground">
                      {product
                        ? scopeText.team.hint
                        : scopeText[eventScope(draft.calendarId, calendars)]
                            .hint}
                    </span>
                  </label>
                  <label className="grid content-start gap-2 text-xs font-medium">
                    유형
                    <FormSelect
                      aria-label="유형"
                      value={draft.kind}
                      onValueChange={(kind) =>
                        patch({ kind: kind as CalendarEvent['kind'] })
                      }
                    >
                      {Object.entries(eventKinds).map(([key, v]) => (
                        <option key={key} value={key}>
                          {v.name}
                        </option>
                      ))}
                    </FormSelect>
                  </label>
                </div>
                {!product && (
                  <>
                    <div className="grid grid-cols-2 gap-4">
                      <label className="grid gap-2 text-xs font-medium">
                        장소
                        <Input
                          value={draft.location ?? ''}
                          onChange={(e) => patch({ location: e.target.value })}
                          placeholder="회의 장소"
                        />
                      </label>
                      <label className="grid gap-2 text-xs font-medium">
                        설비 예약
                        <FormSelect
                          aria-label="설비 예약"
                          value={
                            (model.remote
                              ? draft.facilityId
                              : draft.resource) || 'none'
                          }
                          onValueChange={(resource) =>
                            patch({
                              ...(model.remote
                                ? {
                                    facilityId:
                                      resource === 'none'
                                        ? undefined
                                        : resource,
                                    resource: model.facilities.find(
                                      (f) => f.id === resource,
                                    )?.name,
                                  }
                                : {
                                    resource:
                                      resource === 'none' ? '' : resource,
                                  }),
                            })
                          }
                        >
                          <option value="none">선택 안 함</option>
                          {model.remote
                            ? model.facilities.map((f) => (
                                <option key={f.id} value={f.id}>
                                  {f.name}
                                </option>
                              ))
                            : [
                                '회의실 A',
                                '회의실 B',
                                '온라인 수업 스튜디오',
                                '공용 프로젝터',
                              ].map((r) => (
                                <option key={r} value={r}>
                                  {r}
                                </option>
                              ))}
                        </FormSelect>
                      </label>
                    </div>
                    <label className="grid gap-2 text-xs font-medium">
                      회의 링크
                      <Input
                        type="url"
                        placeholder="https://"
                        value={draft.meetingUrl ?? ''}
                        onChange={(e) => patch({ meetingUrl: e.target.value })}
                      />
                    </label>
                    <label className="grid gap-2 text-xs font-medium">
                      참석자
                      <Input
                        placeholder="이메일을 쉼표로 구분하세요"
                        value={(draft.attendees ?? []).join(', ')}
                        onChange={(e) =>
                          patch({
                            attendees: e.target.value
                              .split(',')
                              .map((s) => s.trim()),
                          })
                        }
                      />
                    </label>
                    <div className="grid grid-cols-2 gap-4">
                      {!draft.version &&
                        !events.some((e) => e.id === draft.id) && (
                          <label className="grid gap-2 text-xs font-medium">
                            반복
                            <FormSelect
                              aria-label="반복"
                              value={draft.repeat ?? 'none'}
                              onValueChange={(repeat) =>
                                patch({
                                  repeat: repeat as CalendarEvent['repeat'],
                                })
                              }
                            >
                              <option value="none">반복 안 함</option>
                              <option value="daily">매일</option>
                              <option value="weekly">매주</option>
                              <option value="monthly">매월</option>
                            </FormSelect>
                          </label>
                        )}
                    </div>
                    {!draft.version &&
                      draft.repeat &&
                      draft.repeat !== 'none' && (
                        <label className="flex items-center gap-3 text-xs">
                          반복 횟수
                          <Input
                            type="number"
                            min={1}
                            max={52}
                            className="w-24"
                            value={draft.repeatCount ?? 4}
                            onChange={(e) =>
                              patch({ repeatCount: Number(e.target.value) })
                            }
                          />
                        </label>
                      )}
                    {!model.remote &&
                      (draft.attendees?.some(Boolean) || draft.resource) && (
                        <div
                          className={`rounded-lg p-3 text-xs ${conflicts.length ? 'bg-amber-50 text-amber-900' : 'bg-emerald-50 text-emerald-800'}`}
                        >
                          <p>
                            {conflicts.length
                              ? `겹치는 일정 ${conflicts.length}건이 있어요.`
                              : '등록된 일정과 겹치지 않아요.'}
                          </p>
                          <Button
                            type="button"
                            variant="ghost"
                            size="sm"
                            className="mt-1 px-0"
                            onClick={() => {
                              const next = nextAvailable(draft, events);
                              if (next) setDraft(next);
                              else
                                model.setError(
                                  '다음 2주 안에 가능한 시간이 없어요.',
                                );
                            }}
                          >
                            다음 빈 시간 찾기
                          </Button>
                        </div>
                      )}
                  </>
                )}
                {model.remote && draft.version && draft.seriesId && (
                  <label className="grid gap-2 text-xs font-medium">
                    변경 범위
                    <FormSelect
                      aria-label="변경 범위"
                      value={draft.apply ?? 'this'}
                      onValueChange={(apply) =>
                        patch({ apply: apply as 'this' | 'series' })
                      }
                    >
                      <option value="this">이 일정만</option>
                      <option value="series">반복 일정 전체 (수정·삭제)</option>
                    </FormSelect>
                  </label>
                )}
                {error && (
                  <p role="alert" className="text-sm text-destructive">
                    {error}
                  </p>
                )}
              </div>
            </fieldset>
            <div className="flex shrink-0 justify-end gap-2 border-t border-border/60 pt-4">
              {(draft.version || events.some((e) => e.id === draft.id)) && (
                <Button
                  type="button"
                  variant="ghost"
                  className="mr-auto text-destructive"
                  disabled={busy || !editable}
                  onClick={() => void persist(true)}
                >
                  일정 삭제
                </Button>
              )}
              <Button
                type="button"
                variant="outline"
                disabled={busy}
                onClick={() => setDraft(null)}
              >
                취소
              </Button>
              <Button type="submit" disabled={busy || !editable}>
                {busy ? '저장 중…' : '저장'}
              </Button>
            </div>
            {!editable && (
              <p className="mt-4 text-xs text-muted-foreground">
                개인 일정은 작성자만, 팀 일정은 작성자 또는 같은 부서 팀장만
                수정할 수 있어요.
              </p>
            )}
          </form>
        )}
      </DialogContent>
    </Dialog>
  );
}
