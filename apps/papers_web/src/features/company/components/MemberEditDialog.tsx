'use client';
import { useState } from 'react';
import { ArrowRight } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogTitle,
} from '@/components/ui/dialog';
import {
  readMemberForm,
  type MemberForm,
  type Option,
  type Person,
  type RosterMode,
} from '@/features/company/schemas/roster';
import { editTitle, type EditAction } from '@/features/company/utils/roster';
import { CompanyError, companyDialog, companySelect } from './CompanyUi';

export type Editing = {
  person: Person;
  action: EditAction;
  /** 대화상자를 연 순간의 후보(열려 있는 동안 목록이 갱신돼도 바뀌지 않는다) */
  choices: { spaces: Option[]; teams: Option[] };
};

const label = 'grid gap-2 text-[13px] font-[550]';
const note = 'text-[13px] leading-[1.7] text-[#777581]';

/** 구성원 상태·역할·사원 권한·스페이스 이동 대화상자 */
export function MemberEditDialog({
  mode,
  editing,
  busy,
  denied,
  canSave,
  choicesFailed,
  error,
  onClose,
  onReload,
  onSubmit,
  onCloseAutoFocus,
}: {
  mode: RosterMode;
  editing: Editing | null;
  busy: boolean;
  denied: boolean;
  /** 후보를 불러오는 중이거나 실패했거나 목록이 없으면 저장할 수 없다 */
  canSave: boolean;
  choicesFailed: boolean;
  error?: string;
  onClose: () => void;
  onReload: () => void;
  onSubmit: (form: MemberForm, teamChoice: string) => void;
  onCloseAutoFocus: (event: Event) => void;
}) {
  return (
    <Dialog
      open={!!editing}
      onOpenChange={(open) => {
        if (!open && !busy) onClose();
      }}
    >
      <DialogContent
        className={companyDialog}
        onCloseAutoFocus={onCloseAutoFocus}
      >
        <DialogTitle>{editTitle(mode, editing?.action)}</DialogTitle>
        <DialogDescription>{editing?.person.email}</DialogDescription>
        {editing && (
          <EditForm
            key={editing.person.id + editing.action}
            mode={mode}
            editing={editing}
            busy={busy}
            denied={denied}
            canSave={canSave}
            choicesFailed={choicesFailed}
            error={error}
            onClose={onClose}
            onReload={onReload}
            onSubmit={onSubmit}
          />
        )}
      </DialogContent>
    </Dialog>
  );
}

function EditForm({
  mode,
  editing,
  busy,
  denied,
  canSave,
  choicesFailed,
  error,
  onClose,
  onReload,
  onSubmit,
}: {
  mode: RosterMode;
  editing: Editing;
  busy: boolean;
  denied: boolean;
  canSave: boolean;
  choicesFailed: boolean;
  error?: string;
  onClose: () => void;
  onReload: () => void;
  onSubmit: (form: MemberForm, teamChoice: string) => void;
}) {
  const { person, action, choices } = editing;
  const [teamChoice, setTeamChoice] = useState(person.teamId ?? '');
  return (
    <form
      className="grid min-w-0 gap-[18px]"
      onSubmit={(e) => {
        e.preventDefault();
        if (busy || !canSave) return;
        onSubmit(readMemberForm(new FormData(e.currentTarget)), teamChoice);
      }}
    >
      <fieldset
        className="m-0 grid min-w-0 gap-4 border-0 p-0"
        disabled={busy || denied}
      >
        {action === 'status' ? (
          <p className={note}>
            {person.status === 'active'
              ? '이 회사의 관리·업무 기능을 사용할 수 없게 됩니다.'
              : '이 회사에서 기존 역할과 스페이스를 다시 사용할 수 있어요.'}
          </p>
        ) : action === 'move' ? (
          <>
            <label className={label}>
              현재 스페이스
              <select
                className={companySelect}
                aria-label="현재 스페이스"
                name="from"
                required={!!person.spaceIds?.length}
              >
                {person.spaceIds?.length ? (
                  person.spaceIds.map((id) => (
                    <option key={id} value={id}>
                      {choices.spaces.find((s) => s.id === id)?.name}
                    </option>
                  ))
                ) : (
                  <option value="">미배정</option>
                )}
              </select>
            </label>
            <ArrowRight size={16} />
            <label className={label}>
              이동할 스페이스
              <select
                className={companySelect}
                aria-label="이동할 스페이스"
                name="to"
                required
                defaultValue=""
              >
                <option value="" disabled>
                  스페이스 선택
                </option>
                {choices.spaces.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name}
                  </option>
                ))}
              </select>
            </label>
            <p className={note}>
              이전 스페이스의 문서 접근 권한이 달라질 수 있어요. 다른 스페이스
              배정은 유지됩니다.
            </p>
          </>
        ) : mode === 'administrators' &&
          action === 'access' &&
          person.employeeEnabled ? (
          <p className={note}>
            사원 권한을 끄면 문서 작성·검토 등 업무 기능을 사용할 수 없어요.
            관리자 기능과 작성 이력은 유지됩니다.
          </p>
        ) : (
          <>
            <label className={label}>
              업무 역할
              <select
                className={companySelect}
                aria-label="업무 역할"
                name="role"
                defaultValue={
                  person.employeeRole ??
                  (person.role === 'leader' ? 'leader' : 'member')
                }
              >
                <option value="member">팀원</option>
                <option value="leader">팀장</option>
              </select>
            </label>
            <label className={label}>
              팀
              <select
                className={companySelect}
                aria-label="팀"
                name="team"
                value={teamChoice}
                onChange={(event) => setTeamChoice(event.target.value)}
              >
                <option value="">미배정</option>
                {choices.teams.map((t) => (
                  <option key={t.id} value={t.id}>
                    {t.name}
                  </option>
                ))}
                <option value="new">+ 새 팀 만들기</option>
              </select>
            </label>
            {teamChoice === 'new' && (
              <label className={label}>
                새 팀 이름
                <Input
                  name="teamName"
                  aria-label="새 팀 이름"
                  placeholder="팀 이름을 입력해 주세요"
                  required
                  maxLength={120}
                />
              </label>
            )}
            {mode === 'administrators' && (
              <div className="grid gap-2.5 rounded-[10px] bg-[#faf9fb] p-3.5 text-[13px]">
                <strong>참여 스페이스</strong>
                {choices.spaces.length ? (
                  choices.spaces.map((s) => (
                    <label key={s.id} className="flex items-center gap-2">
                      <input
                        className="accent-primary"
                        type="checkbox"
                        name="spaces"
                        value={s.id}
                        defaultChecked={person.spaceIds?.includes(s.id)}
                      />
                      {s.name}
                    </label>
                  ))
                ) : (
                  <p>아직 스페이스가 없어요. 생성 후 배정할 수 있어요.</p>
                )}
              </div>
            )}
          </>
        )}
      </fieldset>
      {choicesFailed && (
        <CompanyError>
          최신 정보를 확인하지 못했어요. 선택은 유지되며, 다시 불러온 뒤 저장할
          수 있어요.
          <button type="button" onClick={onReload}>
            다시 불러오기
          </button>
        </CompanyError>
      )}
      {error && <CompanyError>{error}</CompanyError>}
      <DialogFooter className="mt-1.5">
        <Button
          type="button"
          variant="outline"
          disabled={busy}
          onClick={onClose}
        >
          취소
        </Button>
        <Button disabled={busy || !canSave}>
          {busy ? '저장 중…' : '변경하기'}
        </Button>
      </DialogFooter>
    </form>
  );
}
