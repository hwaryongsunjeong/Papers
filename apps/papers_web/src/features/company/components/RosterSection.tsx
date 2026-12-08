'use client';
import { useRef } from 'react';
import { Search, Users } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { useEnter } from '@/lib/motion/use-enter';
import type {
  Option,
  Person,
  RosterMode,
} from '@/features/company/schemas/roster';
import type { EditAction, RosterFilter } from '@/features/company/utils/roster';
import { CompanyEmpty, companySelect, roundIcon } from './CompanyUi';
import { RosterRow } from './RosterRow';

/** 목록 상자(구성원·보낸 초대가 같이 쓴다) */
export const rosterBox =
  'mb-6 overflow-hidden rounded-[18px] border border-[#e8e7ed] bg-background';
/** 목록 상자는 요약보다 조금 늦게 나타난다. */
export const rosterEnter = { delay: 0.04 };
export const rosterToolbar =
  'flex flex-wrap items-center gap-3 border-b border-[#f0eff3] px-[22px] py-5 max-narrow:p-4';
export const rosterHeading = 'mr-auto text-[15px] font-[650] max-narrow:w-full';

const headCell =
  'bg-[#faf9fb] px-[22px] py-3 font-medium whitespace-nowrap text-[#777581] max-narrow:p-3.5';

/** 검색·필터와 구성원 표. 데이터와 동작은 props로 받는다. */
export function RosterSection({
  mode,
  people,
  loading,
  failed,
  spaces,
  filter,
  onFilter,
  busy,
  choicesLoading,
  choicesFailed,
  onEdit,
  onInvite,
}: {
  mode: RosterMode;
  people: Person[];
  loading: boolean;
  failed: boolean;
  spaces: Option[];
  filter: RosterFilter;
  onFilter: (filter: RosterFilter) => void;
  busy: boolean;
  choicesLoading: boolean;
  choicesFailed: boolean;
  onEdit: (person: Person, action: EditAction) => void;
  onInvite: () => void;
}) {
  const box = useRef<HTMLElement>(null);
  useEnter(box, rosterEnter);
  return (
    <section ref={box} className={rosterBox}>
      <div className={rosterToolbar}>
        <h2 className={rosterHeading}>
          {mode === 'administrators' ? '관리자 목록' : '사원 목록'}
        </h2>
        <label className="flex max-w-[300px] min-w-[180px] flex-1 items-center gap-2 text-[#92919d] max-narrow:max-w-none">
          <Search size={16} />
          <Input
            aria-label="이름 또는 이메일 검색"
            placeholder="이름 · 이메일 검색"
            value={filter.search}
            onChange={(e) => onFilter({ ...filter, search: e.target.value })}
          />
        </label>
        {mode === 'employees' && (
          <>
            <select
              className={companySelect}
              aria-label="역할 필터"
              value={filter.role}
              onChange={(e) => onFilter({ ...filter, role: e.target.value })}
            >
              <option value="all">모든 역할</option>
              <option value="leader">팀장</option>
              <option value="member">팀원</option>
            </select>
            <select
              className={companySelect}
              aria-label="스페이스 필터"
              value={filter.space}
              onChange={(e) => onFilter({ ...filter, space: e.target.value })}
            >
              <option value="all">모든 스페이스</option>
              {spaces.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name}
                </option>
              ))}
            </select>
          </>
        )}
      </div>
      {loading ? (
        <CompanyEmpty role="status">구성원을 불러오고 있어요.</CompanyEmpty>
      ) : failed ? (
        <CompanyEmpty>
          목록을 불러오지 못했어요. 다시 불러오기를 눌러 주세요.
        </CompanyEmpty>
      ) : !people.length ? (
        <CompanyEmpty>
          <span className={roundIcon()}>
            <Users size={24} />
          </span>
          <h3>
            {filter.search
              ? '검색 결과가 없어요'
              : mode === 'administrators'
                ? '첫 관리자를 초대해 보세요'
                : '아직 등록된 사원이 없어요'}
          </h3>
          <p>
            {mode === 'administrators'
              ? '이메일을 입력하면 관리자 가입 초대장을 보내드려요.'
              : '스페이스를 만든 뒤 구성원을 초대할 수 있어요.'}
          </p>
          {mode === 'administrators' && !filter.search && (
            <Button variant="outline" onClick={onInvite}>
              관리자 초대
            </Button>
          )}
        </CompanyEmpty>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full border-collapse text-left text-[13px] max-narrow:min-w-[650px]">
            <thead>
              <tr>
                <th className={headCell}>구성원</th>
                <th className={headCell}>
                  {mode === 'administrators' ? '사원 권한' : '역할'}
                </th>
                <th className={headCell}>참여 스페이스</th>
                <th className={headCell}>관리</th>
              </tr>
            </thead>
            <tbody>
              {people.map((person) => (
                <RosterRow
                  key={person.id}
                  person={person}
                  mode={mode}
                  spaces={spaces}
                  busy={busy}
                  choicesLoading={choicesLoading}
                  choicesFailed={choicesFailed}
                  onEdit={(action) => onEdit(person, action)}
                />
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}
