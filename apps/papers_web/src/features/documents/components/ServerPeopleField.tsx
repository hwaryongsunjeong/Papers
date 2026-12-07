import { useState } from 'react';
import { Check, Plus, Search, X } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { UserAvatar } from '@/components/common/UserAvatar';
import { WorkspaceDialog } from '@/features/workspace/components/WorkspaceDialog';
import { roleLabel } from '@/features/workspace/model/ProductProvider';
import {
  referenceLimit,
  selectAll,
  togglePerson,
} from '../model/peopleSelection';

type Person = { id: string; name: string; role: string };

/** The editor's people chips and picker, selecting server members by id. */
export function ServerPeopleField({
  kind,
  choices,
  selected,
  names,
  disabled,
  onChange,
}: {
  kind: 'reviewer' | 'cc';
  choices: Person[];
  selected: string[];
  names: (id: string) => string;
  disabled: boolean;
  onChange: (ids: string[]) => void;
}) {
  const reviewer = kind === 'reviewer';
  const limit = reviewer ? 1 : referenceLimit;
  const label = reviewer ? '리뷰어' : '참조자';
  const [open, setOpen] = useState(false);
  const [draft, setDraft] = useState<string[]>([]);
  const [query, setQuery] = useState('');
  const matches = choices.filter((m) => m.name.includes(query.trim()));
  return (
    <section className="writePeopleField">
      <h3>{reviewer ? '리뷰어 · 팀장 1명' : '참조자 · 댓글 가능'}</h3>
      <div className="writePeopleChips">
        {selected.map((id) => (
          <span className="writePersonChip" key={id}>
            <UserAvatar name={names(id)} size="group" />
            {names(id)}
            {!disabled && (
              <button
                type="button"
                aria-label={`${names(id)} ${label} 제거`}
                onClick={() => onChange(selected.filter((v) => v !== id))}
              >
                <X size={12} />
              </button>
            )}
          </span>
        ))}
        {!disabled && (
          <button
            type="button"
            className="writeAddPerson"
            aria-label={label + ' 추가'}
            onClick={() => {
              setDraft(selected);
              setQuery('');
              setOpen(true);
            }}
          >
            <Plus size={12} />
            추가
          </button>
        )}
        {disabled && !selected.length && <small>지정하지 않았어요</small>}
      </div>
      <WorkspaceDialog
        open={open}
        onOpenChange={setOpen}
        title={label + ' 선택'}
      >
        <div className="writePersonPicker">
          <p>
            {reviewer
              ? '검토를 맡을 팀장 1명을 선택해 주세요.'
              : '이 문서를 함께 확인할 사람을 선택해 주세요.'}
          </p>
          <label className="writeItemSearch">
            <Search size={15} />
            <input
              aria-label="사람 이름 검색"
              placeholder="이름으로 검색"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
            />
          </label>
          {!reviewer && (
            <button
              type="button"
              className="writeSelectAll"
              onClick={() =>
                setDraft(
                  selectAll(
                    draft,
                    choices.map((m) => m.id),
                    limit,
                  ),
                )
              }
            >
              전체 추가
            </button>
          )}
          <div
            className="writePersonOptions"
            role={reviewer ? 'radiogroup' : 'group'}
            aria-label={label}
          >
            {matches.map((member) => (
              <label key={member.id}>
                <input
                  type={reviewer ? 'radio' : 'checkbox'}
                  name={'document-' + kind}
                  checked={draft.includes(member.id)}
                  disabled={
                    !reviewer &&
                    draft.length >= limit &&
                    !draft.includes(member.id)
                  }
                  onChange={() =>
                    setDraft(togglePerson(draft, member.id, limit))
                  }
                />
                <UserAvatar name={member.name} />
                <span>
                  <strong>{member.name}</strong>
                  <small>{roleLabel[member.role] ?? member.role}</small>
                </span>
                {draft.includes(member.id) && <Check size={16} />}
              </label>
            ))}
            {!matches.length && <p>선택할 수 있는 사람이 없어요</p>}
          </div>
          {!reviewer && choices.length > limit && (
            <p role="status">
              참조자는 {limit}명까지 지정할 수 있어요. ({draft.length}/{limit})
            </p>
          )}
          <div className="actions">
            <Button variant="outline" onClick={() => setOpen(false)}>
              취소
            </Button>
            <Button
              onClick={() => {
                onChange(draft);
                setOpen(false);
              }}
            >
              확인
            </Button>
          </div>
        </div>
      </WorkspaceDialog>
    </section>
  );
}
