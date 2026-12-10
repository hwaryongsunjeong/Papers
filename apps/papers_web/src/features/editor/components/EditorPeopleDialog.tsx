'use client';
import { Search, Check } from 'lucide-react';
import { Button, PopoverContent } from '@/components/ui';
import { UserAvatar } from '@/components/common/UserAvatar';
import type { EditorSidebarState } from '../hooks/useEditorSidebarState';
/** Interactive anchored picker; keeping kind stable prevents the closing reviewer from becoming a CC picker. */
export function EditorPeopleDialog({
  model,
  kind,
}: {
  model: EditorSidebarState;
  kind: 'reviewer' | 'cc';
}) {
  const {
    update,
    setPersonPicker,
    personDraft,
    setPersonDraft,
    personQuery,
    setPersonQuery,
    members,
  } = model;
  const choices = members.filter(
    (m) =>
      (kind !== 'reviewer' || m.role === '팀장') &&
      m.name.includes(personQuery.trim()),
  );
  return (
    <PopoverContent
      side="left"
      align="start"
      aria-label={kind === 'reviewer' ? '리뷰어 선택' : '참조자 선택'}
    >
      <h3 className="text-sm font-semibold">
        {kind === 'reviewer' ? '리뷰어 선택' : '참조자 선택'}
      </h3>
      <p className="mb-3 mt-1 text-xs text-muted-foreground">
        {kind === 'reviewer'
          ? '검토를 맡을 팀장 1명을 선택하세요.'
          : '함께 확인할 사람을 선택하세요.'}
      </p>
      <label className="flex items-center gap-2 rounded-lg border border-input px-3 py-2">
        <Search size={14} className="text-muted-foreground" />
        <input
          autoFocus
          aria-label="사람 이름 검색"
          placeholder="이름으로 검색"
          value={personQuery}
          onChange={(e) => setPersonQuery(e.target.value)}
          className="min-w-0 flex-1 border-0 bg-transparent p-0 text-sm shadow-none outline-none focus-visible:ring-0"
        />
      </label>
      <div
        className="my-3 max-h-60 overflow-y-auto"
        role={kind === 'reviewer' ? 'radiogroup' : 'group'}
        aria-label={kind === 'reviewer' ? '리뷰어' : '참조자'}
      >
        {choices.map((member) => (
          <label
            key={member.name}
            className="flex cursor-pointer items-center gap-2 rounded-lg p-2 hover:bg-muted has-[:checked]:bg-primary/5"
          >
            <input
              className="sr-only peer"
              type={kind === 'reviewer' ? 'radio' : 'checkbox'}
              name={`people-${kind}`}
              checked={personDraft.includes(member.name)}
              onChange={() =>
                setPersonDraft(
                  kind === 'reviewer'
                    ? [member.name]
                    : personDraft.includes(member.name)
                      ? personDraft.filter((n) => n !== member.name)
                      : [...personDraft, member.name],
                )
              }
            />
            <UserAvatar name={member.name} />
            <span className="flex-1 text-sm peer-focus-visible:outline-2">
              <b>{member.name}</b>
              <small className="block text-xs text-muted-foreground">
                {member.role}
              </small>
            </span>
            {personDraft.includes(member.name) && (
              <Check size={15} className="text-primary" />
            )}
          </label>
        ))}
        {!choices.length && (
          <p className="p-3 text-sm text-muted-foreground">
            검색된 사람이 없어요.
          </p>
        )}
      </div>
      <div className="flex justify-end gap-2 border-t border-border pt-3">
        <Button
          size="sm"
          variant="outline"
          onClick={() => setPersonPicker(null)}
        >
          닫기
        </Button>
        <Button
          size="sm"
          onClick={() => {
            if (
              update(
                kind === 'reviewer'
                  ? { reviewer: personDraft[0] ?? '' }
                  : { cc: personDraft },
              )
            )
              setPersonPicker(null);
          }}
        >
          확인
        </Button>
      </div>
    </PopoverContent>
  );
}
