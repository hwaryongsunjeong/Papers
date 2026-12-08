import { marketingClassNames } from '@/features/marketing/components/marketingStyles';
import type { ReactNode } from 'react';
import { Button } from '@/components/ui';
import { cn } from '@/lib/utils';
import type {
  Option,
  Person,
  RosterMode,
} from '@/features/company/schemas/roster';
import type { EditAction } from '@/features/company/utils/roster';
import { Pill } from './CompanyUi';

export const rosterCell =
  'border-t border-[#f0eff3] px-[22px] py-[18px] align-middle max-narrow:p-3.5';

/** 구성원 표의 한 줄 */
export function RosterRow({
  person,
  mode,
  spaces,
  busy,
  choicesLoading,
  choicesFailed,
  onEdit,
}: {
  person: Person;
  mode: RosterMode;
  spaces: Option[];
  busy: boolean;
  choicesLoading: boolean;
  choicesFailed: boolean;
  onEdit: (action: EditAction) => void;
}) {
  const inactive = person.status !== 'active';
  const statusLabel = inactive ? '다시 활성화' : '비활성화';
  return (
    <tr data-disabled={inactive}>
      <td className={marketingClassNames(rosterCell)}>
        <div
          className={marketingClassNames(
            cn(
              'flex min-w-[200px] items-center gap-3',
              inactive && 'opacity-48',
            ),
          )}
        >
          <span
            className={
              'grid size-[38px] min-w-[38px] place-items-center rounded-xl border border-[#e7e0e9] bg-[#ede8ef] font-[650] text-[#665264]'
            }
          >
            {person.name.slice(0, 1)}
          </span>
          <div className={'grid gap-1'}>
            <strong className={'text-[13px]'}>{person.name}</strong>
            <span
              className={'text-[12px] text-[#7b7985] [overflow-wrap:anywhere]'}
            >
              {person.email}
            </span>
          </div>
          {inactive && <Pill>비활성</Pill>}
        </div>
      </td>
      <td className={marketingClassNames(rosterCell)}>
        {mode === 'administrators' ? (
          <button
            className={marketingClassNames(
              'group relative flex h-7 w-[58px] items-center justify-end gap-1.5 rounded-2xl border-0 bg-[#d7d6de] px-[7px] py-1 text-[10px] font-bold text-[#5e5b69] disabled:cursor-not-allowed disabled:opacity-45 aria-checked:justify-start aria-checked:bg-primary aria-checked:text-white',
            )}
            role="switch"
            aria-label={`${person.email} 사원 권한`}
            aria-checked={person.employeeEnabled}
            disabled={busy || inactive}
            onClick={() => onEdit('access')}
          >
            <i
              className={
                'absolute top-1 left-1 size-5 rounded-full bg-white shadow-[0_1px_3px_#0002] [transition:left_0.2s] group-aria-checked:left-[34px]'
              }
            />
            <span>{person.employeeEnabled ? 'ON' : 'OFF'}</span>
          </button>
        ) : (
          <Pill>{person.role === 'leader' ? '팀장' : '팀원'}</Pill>
        )}
        {mode === 'administrators' && person.employeeEnabled && (
          <small className={'mt-[7px] block text-[11px] text-[#7d7885]'}>
            {person.employeeRole === 'leader' ? '팀장' : '팀원'}{' '}
            <button
              className={'ml-1.5 text-primary underline'}
              onClick={() => onEdit('role')}
            >
              설정
            </button>
          </small>
        )}
      </td>
      <td className={marketingClassNames(rosterCell)}>
        <div className={'flex min-w-[100px] flex-wrap gap-[5px]'}>
          {mode !== 'administrators' || person.employeeEnabled ? (
            person.spaceIds?.length ? (
              person.spaceIds.map((id) => (
                <SpaceBadge key={id}>
                  {spaces.find((s) => s.id === id)?.name ?? '스페이스'}
                </SpaceBadge>
              ))
            ) : (
              <SpaceBadge>미배정</SpaceBadge>
            )
          ) : (
            <SpaceBadge>관리 업무만 사용</SpaceBadge>
          )}
        </div>
      </td>
      <td className={marketingClassNames(rosterCell)}>
        <div className={'flex gap-1.5 whitespace-nowrap'}>
          {mode === 'employees' && (
            <>
              <Button
                size="sm"
                variant="outline"
                disabled={busy || inactive}
                onClick={() => onEdit('role')}
              >
                역할 변경
              </Button>
              <Button
                size="sm"
                variant="ghost"
                disabled={busy || choicesLoading || choicesFailed || inactive}
                onClick={() => onEdit('move')}
              >
                스페이스 이동
              </Button>
            </>
          )}
          <Button
            size="sm"
            variant="ghost"
            disabled={busy || (mode === 'employees' && choicesFailed)}
            onClick={() => onEdit('status')}
          >
            {statusLabel}
          </Button>
        </div>
      </td>
    </tr>
  );
}

function SpaceBadge({ children }: { children: ReactNode }) {
  return (
    <span
      className={
        'rounded-md border border-[#efedf3] bg-[#f7f6f9] px-[7px] py-1 text-[11px] text-[#6e6b79]'
      }
    >
      {children}
    </span>
  );
}
