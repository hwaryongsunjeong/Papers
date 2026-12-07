'use client';
import { useParams } from 'next/navigation';
import Link from 'next/link';
import { useRef, useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import {
  MailPlus,
  ShieldCheck,
  Users,
  X,
  ArrowRight,
  Search,
  Mail,
  Building2,
  Check,
} from 'lucide-react';
import { useSession } from '@/features/auth/api/session';
import { api, ApiError, type Account } from '@/lib/api/client';
import { apiKey } from '@/lib/api/query-client';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import {
  Dialog,
  DialogContent,
  DialogTitle,
  DialogDescription,
  DialogFooter,
} from '@/components/ui/dialog';
import '@/styles/company-management.css';

type Person = {
  id: string;
  name: string;
  email: string;
  role: string;
  employeeEnabled: boolean;
  employeeRole: string | null;
  isAdministrator: boolean;
  version: number;
  status: string;
  teamId: string | null;
  spaceIds?: string[];
};
type Invite = {
  id: string;
  email: string;
  expiresAt: string;
  expired?: boolean;
  deliveryStatus: string;
  batchId: string;
};
type Option = { id: string; name: string };
type Data = {
  items: Person[];
  nextCursor: string | null;
  invites?: Invite[];
  invitesNextCursor?: string | null;
  spaces?: Option[];
  teams: Option[];
  delivery?: string;
};
type Mode = 'administrators' | 'employees';
const validEmail = (s: string) =>
  /^[^\s@,]+@[^\s@,]+\.[^\s@,]+$/.test(s) && s.length <= 254;
const statusLabels: Record<string, string> = {
  queued: '발송 준비',
  sending: '발송 중',
  sent: '수락 대기',
  local: '개발 메일함',
  retry: '다시 발송 중',
  failed: '발송 실패',
};
export function CompanyBoard({ mode }: { mode: Mode }) {
  const { companyId } = useParams<{ companyId: string }>(),
    session = useSession();
  if (!session.account?.user)
    return (
      <div className="companyBoard">
        <p role="status">
          {session.error?.message ?? '계정을 확인하고 있어요.'}
        </p>
        <Link href="/login">로그인</Link>
      </div>
    );
  return (
    <Board
      key={session.account.user.id + ':' + companyId + ':' + mode}
      mode={mode}
      companyId={companyId}
      account={session.account}
    />
  );
}
function Board({
  mode,
  companyId,
  account,
}: {
  mode: Mode;
  companyId: string;
  account: Account;
}) {
  const company = account.companies?.find((c) => c.id === companyId),
    owner = !!company?.isOwner,
    admin = !!company?.isAdministrator;
  const allowed =
    company?.policyVersion === 2 && (mode === 'administrators' ? owner : admin);
  const path = '/companies/' + companyId,
    client = useQueryClient();
  const endpoint =
    path +
    (mode === 'administrators' ? '/administrators' : '/employee-management');
  const queryKey = apiKey(account.user!.id, 'identity', endpoint);
  const query = useQuery({
    queryKey,
    queryFn: async ({ signal }) => {
      const first = await api<Data>('identity', endpoint + '?limit=100', {
        signal,
      });
      let next = first.nextCursor;
      const items = [...first.items];
      while (next) {
        const more = await api<Data>(
          'identity',
          endpoint + '?limit=100&cursor=' + encodeURIComponent(next),
          { signal },
        );
        items.push(...more.items);
        next = more.nextCursor;
      }
      const invites = [...(first.invites ?? [])];
      let inviteCursor = first.invitesNextCursor;
      while (inviteCursor) {
        const more = await api<Data>(
          'identity',
          endpoint +
            '?limit=100&inviteCursor=' +
            encodeURIComponent(inviteCursor),
          { signal },
        );
        invites.push(...(more.invites ?? []));
        inviteCursor = more.invitesNextCursor;
      }
      return {
        ...first,
        items,
        invites: invites.map((invite) => ({
          ...invite,
          expired:
            new Date(
              invite.expiresAt.endsWith('Z')
                ? invite.expiresAt
                : invite.expiresAt + 'Z',
            ).getTime() <= Date.now(),
        })),
      };
    },
    enabled: allowed,
    refetchInterval: 15000,
    refetchIntervalInBackground: false,
    retry: false,
  });
  const spaces = useQuery({
    queryKey: apiKey(account.user!.id, 'identity', path + '/spaces'),
    queryFn: () => api<{ items: Option[] }>('identity', path + '/spaces'),
    enabled: allowed && admin,
  });
  const denied =
    query.error instanceof ApiError &&
    [401, 403, 404].includes(query.error.status);
  const data = denied ? undefined : query.data;
  const choicesFailed =
    !!query.error || (mode === 'employees' && !!spaces.error);
  const choicesLoading = mode === 'employees' && spaces.isPending;
  const [search, setSearch] = useState(''),
    [roleFilter, setRoleFilter] = useState('all'),
    [spaceFilter, setSpaceFilter] = useState('all');
  const [inviteOpen, setInviteOpenState] = useState(false),
    [busy, setBusy] = useState(false),
    [error, setError] = useState(''),
    [notice, setNotice] = useState('');
  const [editing, setEditingState] = useState<{
    person: Person;
    action: 'access' | 'role' | 'move' | 'status';
  } | null>(null);
  const [choices, setChoices] = useState<{ spaces: Option[]; teams: Option[] }>(
    { spaces: [], teams: [] },
  );
  const [teamChoice, setTeamChoice] = useState('');
  const [confirmation, setConfirmationState] = useState<{
    invite: Invite;
    action: 'resend' | 'revoke';
  } | null>(null);
  const returnFocus = useRef<HTMLElement | null>(null);
  function captureFocus() {
    if (document.activeElement instanceof HTMLElement)
      returnFocus.current = document.activeElement;
  }
  function restoreFocus(event: Event) {
    event.preventDefault();
    const target = returnFocus.current;
    if (
      target?.isConnected &&
      !target.matches(':disabled') &&
      !target.closest('[inert]')
    ) {
      target.focus();
      if (document.activeElement === target) return;
    }
    document
      .querySelector<HTMLElement>(
        '.companyHeaderActions button:not(:disabled), .companyHeaderActions a',
      )
      ?.focus();
  }
  function setInviteOpen(value: boolean) {
    if (value) captureFocus();
    setInviteOpenState(value);
  }
  function setEditing(value: typeof editing) {
    if (value) {
      if (value.action === 'move' && (choicesLoading || choicesFailed)) return;
      captureFocus();
      setChoices({ spaces: availableSpaces, teams: data?.teams ?? [] });
      setTeamChoice(value.person.teamId ?? '');
    }
    setError('');
    setEditingState(value);
  }
  function setConfirmation(value: typeof confirmation) {
    if (value) captureFocus();
    setError('');
    setConfirmationState(value);
  }
  const operation = useRef<string | null>(null);
  const availableSpaces = data?.spaces ?? spaces.data?.items ?? [];
  async function mutate(url: string, method: string, body?: unknown) {
    const current = await api<Account>('identity', '/auth/me');
    if (current.user?.id !== account.user?.id)
      throw new Error('계정이 변경됐어요. 페이지를 새로고침해 주세요.');
    try {
      await api('identity', url, { method, body, csrf: current.csrfToken });
    } catch (error) {
      if (error instanceof ApiError && error.status === 409) {
        await client.invalidateQueries({ queryKey });
        // Keep the dialog's focus trap until the row controls are enabled again.
        setBusy(false);
        setEditingState(null);
        setConfirmationState(null);
        throw new Error(
          '정보가 변경됐어요. 최신 목록을 확인한 뒤 다시 선택해 주세요.',
        );
      }
      throw error;
    }
    await client.invalidateQueries({ queryKey });
  }
  if (!allowed)
    return (
      <section className="companyBoard">
        <h1>회사 관리</h1>
        <p>
          이 회사의 {mode === 'administrators' ? '대표' : '관리자'}만 사용할 수
          있어요.
        </p>
        <Button asChild variant="outline">
          <Link href="/">홈으로</Link>
        </Button>
      </section>
    );
  const filtered = (data?.items ?? []).filter(
    (p) =>
      (p.name + ' ' + p.email).toLowerCase().includes(search.toLowerCase()) &&
      (roleFilter === 'all' || p.role === roleFilter) &&
      (spaceFilter === 'all' || p.spaceIds?.includes(spaceFilter)),
  );
  return (
    <section className="companyBoard">
      <header className="companyBoardHeader">
        <div>
          <p className="companyEyebrow">
            <Building2 size={14} />
            {company?.name}
          </p>
          <h1>{mode === 'administrators' ? '관리자 관리' : '사원 관리'}</h1>
          <p>
            {mode === 'administrators'
              ? '함께 회사를 운영할 관리자를 초대하고 업무 권한을 관리해요.'
              : '팀의 역할과 참여 스페이스를 한곳에서 관리해요.'}
          </p>
        </div>
        <div className="companyHeaderActions">
          {mode === 'administrators' ? (
            <Button onClick={() => setInviteOpen(true)}>
              <MailPlus size={16} />
              관리자 초대
            </Button>
          ) : (
            <Button asChild>
              <Link href={'/spaces/new?company=' + companyId}>
                스페이스 만들기
              </Link>
            </Button>
          )}
        </div>
      </header>
      <nav className="companyBoardTabs" aria-label="회사 관리 메뉴">
        {owner && (
          <Link
            aria-current={mode === 'administrators' ? 'page' : undefined}
            href={path + '/administrators'}
          >
            <ShieldCheck size={16} />
            관리자
          </Link>
        )}
        {admin && (
          <Link
            aria-current={mode === 'employees' ? 'page' : undefined}
            href={path + '/employees'}
          >
            <Users size={16} />
            사원
          </Link>
        )}
      </nav>
      <div className="companyBoardSummary">
        <span className="companyRoundIcon">
          {mode === 'administrators' ? (
            <ShieldCheck size={22} />
          ) : (
            <Users size={22} />
          )}
        </span>
        <div>
          <strong>
            {data?.items.length ?? '—'}
            <small>명</small>
          </strong>
          <span>
            {mode === 'administrators' ? '등록된 관리자' : '회사 사원'}
          </span>
        </div>
        {mode === 'administrators' && (
          <div className="companyPendingCount">
            <strong>{data?.invites?.length ?? 0}</strong>
            <span>초대 대기</span>
          </div>
        )}
      </div>
      {notice && (
        <p role="status" className="companySuccess">
          <Check size={16} />
          {notice}
        </p>
      )}
      {(error || query.error || (mode === 'employees' && spaces.error)) && (
        <p role="alert" className="companyError">
          {error || query.error?.message || spaces.error?.message}{' '}
          <button
            onClick={() => {
              void query.refetch();
              if (mode === 'employees') void spaces.refetch();
            }}
          >
            다시 불러오기
          </button>
        </p>
      )}
      {choicesLoading && (
        <p role="status" className="text-sm text-muted-foreground">
          스페이스를 불러오고 있어요. 잠시 후 이동할 수 있어요.
        </p>
      )}
      <section className="companyRoster">
        <div className="companyRosterToolbar">
          <h2>{mode === 'administrators' ? '관리자 목록' : '사원 목록'}</h2>
          <label className="companySearch">
            <Search size={16} />
            <Input
              aria-label="이름 또는 이메일 검색"
              placeholder="이름 · 이메일 검색"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </label>
          {mode === 'employees' && (
            <>
              <select
                aria-label="역할 필터"
                value={roleFilter}
                onChange={(e) => setRoleFilter(e.target.value)}
              >
                <option value="all">모든 역할</option>
                <option value="leader">팀장</option>
                <option value="member">팀원</option>
              </select>
              <select
                aria-label="스페이스 필터"
                value={spaceFilter}
                onChange={(e) => setSpaceFilter(e.target.value)}
              >
                <option value="all">모든 스페이스</option>
                {availableSpaces.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name}
                  </option>
                ))}
              </select>
            </>
          )}
        </div>
        {query.isPending ? (
          <div className="companyEmpty" role="status">
            구성원을 불러오고 있어요.
          </div>
        ) : !data && query.error ? (
          <div className="companyEmpty">
            목록을 불러오지 못했어요. 다시 불러오기를 눌러 주세요.
          </div>
        ) : !filtered.length ? (
          <div className="companyEmpty">
            <span className="companyRoundIcon">
              <Users size={24} />
            </span>
            <h3>
              {search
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
            {mode === 'administrators' && !search && (
              <Button variant="outline" onClick={() => setInviteOpen(true)}>
                관리자 초대
              </Button>
            )}
          </div>
        ) : (
          <div className="companyTableScroll">
            <table>
              <thead>
                <tr>
                  <th>구성원</th>
                  <th>{mode === 'administrators' ? '사원 권한' : '역할'}</th>
                  <th>참여 스페이스</th>
                  <th>관리</th>
                </tr>
              </thead>
              <tbody>
                {filtered.map((person) => (
                  <tr
                    key={person.id}
                    data-disabled={person.status !== 'active'}
                  >
                    <td>
                      <div className="companyPerson">
                        <span className="companyAvatar">
                          {person.name.slice(0, 1)}
                        </span>
                        <div>
                          <strong>{person.name}</strong>
                          <span>{person.email}</span>
                        </div>
                        {person.status !== 'active' && (
                          <span className="companyPill">비활성</span>
                        )}
                      </div>
                    </td>
                    <td>
                      {mode === 'administrators' ? (
                        <button
                          className="companyToggle"
                          role="switch"
                          aria-label={`${person.email} 사원 권한`}
                          aria-checked={!!person.employeeEnabled}
                          disabled={busy || person.status !== 'active'}
                          onClick={() =>
                            setEditing({ person, action: 'access' })
                          }
                        >
                          <i />
                          <span>{person.employeeEnabled ? 'ON' : 'OFF'}</span>
                        </button>
                      ) : (
                        <span className="companyPill">
                          {person.role === 'leader' ? '팀장' : '팀원'}
                        </span>
                      )}
                      {mode === 'administrators' &&
                        !!person.employeeEnabled && (
                          <small className="companyRoleLabel">
                            {person.employeeRole === 'leader' ? '팀장' : '팀원'}{' '}
                            <button
                              onClick={() =>
                                setEditing({ person, action: 'role' })
                              }
                            >
                              설정
                            </button>
                          </small>
                        )}
                    </td>
                    <td>
                      <div className="companySpaceBadges">
                        {mode !== 'administrators' || person.employeeEnabled ? (
                          person.spaceIds?.length ? (
                            person.spaceIds.map((id) => (
                              <span key={id}>
                                {availableSpaces.find((s) => s.id === id)
                                  ?.name ?? '스페이스'}
                              </span>
                            ))
                          ) : (
                            <span>미배정</span>
                          )
                        ) : (
                          <span>관리 업무만 사용</span>
                        )}
                      </div>
                    </td>
                    <td>
                      <div className="companyRowActions">
                        {mode === 'employees' ? (
                          <>
                            <Button
                              size="sm"
                              variant="outline"
                              disabled={busy || person.status !== 'active'}
                              onClick={() =>
                                setEditing({ person, action: 'role' })
                              }
                            >
                              역할 변경
                            </Button>
                            <Button
                              size="sm"
                              variant="ghost"
                              disabled={
                                busy ||
                                choicesLoading ||
                                choicesFailed ||
                                person.status !== 'active'
                              }
                              onClick={() => {
                                operation.current = crypto.randomUUID();
                                setEditing({ person, action: 'move' });
                              }}
                            >
                              스페이스 이동
                            </Button>
                            <Button
                              size="sm"
                              variant="ghost"
                              disabled={busy || choicesFailed}
                              onClick={() =>
                                setEditing({ person, action: 'status' })
                              }
                            >
                              {person.status === 'active'
                                ? '비활성화'
                                : '다시 활성화'}
                            </Button>
                          </>
                        ) : (
                          <Button
                            size="sm"
                            variant="ghost"
                            disabled={busy}
                            onClick={() =>
                              setEditing({ person, action: 'status' })
                            }
                          >
                            {person.status === 'active'
                              ? '비활성화'
                              : '다시 활성화'}
                          </Button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
      {mode === 'administrators' && !!data?.invites?.length && (
        <section className="companyRoster">
          <div className="companyRosterToolbar">
            <h2>
              보낸 초대 <span>{data.invites.length}</span>
            </h2>
            <p>
              {data.delivery === 'local'
                ? '개발 메일함에서 확인할 수 있어요.'
                : '초대 수락 상태가 자동으로 갱신돼요.'}
            </p>
          </div>
          <ul className="companyInviteList">
            {data.invites.map((invite) => (
              <li key={invite.id}>
                <span className="companyRoundIcon">
                  <Mail size={17} />
                </span>
                <div>
                  <strong>{invite.email}</strong>
                  <span>
                    {new Date(
                      invite.expiresAt.endsWith('Z')
                        ? invite.expiresAt
                        : invite.expiresAt + 'Z',
                    ).toLocaleDateString('ko-KR')}
                    까지 유효
                  </span>
                </div>
                <span
                  className="companyPill"
                  data-error={invite.deliveryStatus === 'failed'}
                >
                  {invite.expired
                    ? '기간 만료'
                    : (statusLabels[invite.deliveryStatus] ??
                      invite.deliveryStatus)}
                </span>
                <Button
                  size="sm"
                  variant="ghost"
                  disabled={busy}
                  onClick={() => {
                    operation.current = crypto.randomUUID();
                    setConfirmation({ invite, action: 'resend' });
                  }}
                >
                  다시 보내기
                </Button>
                <Button
                  size="sm"
                  variant="ghost"
                  disabled={busy}
                  onClick={() => setConfirmation({ invite, action: 'revoke' })}
                >
                  취소
                </Button>
              </li>
            ))}
          </ul>
        </section>
      )}
      <InviteDialog
        open={inviteOpen}
        onOpenChange={setInviteOpen}
        restoreFocus={restoreFocus}
        submit={async (emails) => {
          const body = emails.join(',');
          if (operation.current?.startsWith(body + '|') !== true)
            operation.current = body + '|' + crypto.randomUUID();
          const current = await api<Account>('identity', '/auth/me');
          if (current.user?.id !== account.user?.id)
            throw new Error('계정이 변경됐어요. 페이지를 새로고침해 주세요.');
          const result = await api<{
            results?: { email: string; status: string }[];
          }>('identity', path + '/admin-invitation-batches', {
            method: 'POST',
            csrf: current.csrfToken,
            body: { emails, requestId: operation.current.split('|')[1] },
          });
          await client.invalidateQueries({ queryKey });
          const skipped =
            result.results?.filter((r) => r.status !== 'queued').length ?? 0;
          setNotice(
            skipped
              ? `초대를 처리했어요. ${skipped}명은 이미 관리자이거나 초대 대기 중이에요.`
              : '초대장을 준비했어요. 아래에서 발송 상태를 확인해 주세요.',
          );
        }}
      />
      <Dialog
        open={!!editing}
        onOpenChange={(open) => {
          if (!open && !busy) setEditing(null);
        }}
      >
        <DialogContent
          className="companyDialog"
          onCloseAutoFocus={restoreFocus}
        >
          <DialogTitle>
            {editing?.action === 'status'
              ? mode === 'administrators'
                ? '관리자 상태 변경'
                : '사원 상태 변경'
              : editing?.action === 'move'
                ? '스페이스 이동'
                : mode === 'administrators'
                  ? '사원 권한 설정'
                  : '역할 변경'}
          </DialogTitle>
          <DialogDescription>{editing?.person.email}</DialogDescription>
          {editing && (
            <form
              key={editing.person.id + editing.action}
              onSubmit={async (e) => {
                e.preventDefault();
                if (busy || choicesFailed || choicesLoading || !data) return;
                const form = new FormData(e.currentTarget),
                  p = editing.person;
                setBusy(true);
                setError('');
                try {
                  if (editing.action === 'status')
                    await mutate(
                      mode === 'administrators'
                        ? path + '/administrators/' + p.id + '/status'
                        : path + '/employees/' + p.id,
                      'PATCH',
                      {
                        status: p.status === 'active' ? 'disabled' : 'active',
                        version: p.version,
                      },
                    );
                  else if (editing.action === 'move')
                    await mutate(
                      path + '/employees/' + p.id + '/space-transfers',
                      'POST',
                      {
                        fromSpaceId: form.get('from') || null,
                        toSpaceId: form.get('to'),
                        version: p.version,
                        requestId: operation.current,
                      },
                    );
                  else if (mode === 'administrators') {
                    const enabled =
                      editing.action === 'role' || !p.employeeEnabled;
                    await mutate(
                      path + '/administrators/' + p.id + '/employee-access',
                      'PATCH',
                      {
                        enabled,
                        ...(enabled
                          ? {
                              role: form.get('role'),
                              ...(teamChoice === 'new'
                                ? { teamName: form.get('teamName') }
                                : { teamId: teamChoice || null }),
                              spaceIds: form.getAll('spaces'),
                            }
                          : {}),
                        version: p.version,
                      },
                    );
                  } else
                    await mutate(path + '/employees/' + p.id, 'PATCH', {
                      role: form.get('role'),
                      ...(teamChoice === 'new'
                        ? { teamName: form.get('teamName') }
                        : { teamId: teamChoice || null }),
                      version: p.version,
                    });
                  setEditing(null);
                  setNotice('변경 사항을 저장했어요.');
                } catch (error) {
                  setError(
                    error instanceof Error
                      ? error.message
                      : '저장하지 못했어요.',
                  );
                } finally {
                  setBusy(false);
                }
              }}
            >
              <fieldset disabled={busy || denied}>
                {editing.action === 'status' ? (
                  <p>
                    {editing.person.status === 'active'
                      ? '이 회사의 관리·업무 기능을 사용할 수 없게 됩니다.'
                      : '이 회사에서 기존 역할과 스페이스를 다시 사용할 수 있어요.'}
                  </p>
                ) : editing.action === 'move' ? (
                  <>
                    <label>
                      현재 스페이스
                      <select
                        aria-label="현재 스페이스"
                        name="from"
                        required={!!editing.person.spaceIds?.length}
                      >
                        {editing.person.spaceIds?.length ? (
                          editing.person.spaceIds.map((id) => (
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
                    <label>
                      이동할 스페이스
                      <select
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
                    <p>
                      이전 스페이스의 문서 접근 권한이 달라질 수 있어요. 다른
                      스페이스 배정은 유지됩니다.
                    </p>
                  </>
                ) : mode === 'administrators' &&
                  editing.action === 'access' &&
                  editing.person.employeeEnabled ? (
                  <p>
                    사원 권한을 끄면 문서 작성·검토 등 업무 기능을 사용할 수
                    없어요. 관리자 기능과 작성 이력은 유지됩니다.
                  </p>
                ) : (
                  <>
                    <label>
                      업무 역할
                      <select
                        aria-label="업무 역할"
                        name="role"
                        defaultValue={
                          editing.person.employeeRole ??
                          (editing.person.role === 'leader'
                            ? 'leader'
                            : 'member')
                        }
                      >
                        <option value="member">팀원</option>
                        <option value="leader">팀장</option>
                      </select>
                    </label>
                    <label>
                      팀
                      <select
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
                      <label>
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
                      <div className="companySpaceChoices">
                        <strong>참여 스페이스</strong>
                        {choices.spaces.length ? (
                          choices.spaces.map((s) => (
                            <label key={s.id}>
                              <input
                                type="checkbox"
                                name="spaces"
                                value={s.id}
                                defaultChecked={editing.person.spaceIds?.includes(
                                  s.id,
                                )}
                              />
                              {s.name}
                            </label>
                          ))
                        ) : (
                          <p>
                            아직 스페이스가 없어요. 생성 후 배정할 수 있어요.
                          </p>
                        )}
                      </div>
                    )}
                  </>
                )}
              </fieldset>
              {choicesFailed && (
                <p className="companyError" role="alert">
                  최신 정보를 확인하지 못했어요. 선택은 유지되며, 다시 불러온 뒤
                  저장할 수 있어요.
                  <button
                    type="button"
                    onClick={() => {
                      void query.refetch();
                      if (mode === 'employees') void spaces.refetch();
                    }}
                  >
                    다시 불러오기
                  </button>
                </p>
              )}
              {error && (
                <p className="companyError" role="alert">
                  {error}
                </p>
              )}
              <DialogFooter>
                <Button
                  type="button"
                  variant="outline"
                  disabled={busy}
                  onClick={() => setEditing(null)}
                >
                  취소
                </Button>
                <Button
                  disabled={busy || choicesFailed || choicesLoading || !data}
                >
                  {busy ? '저장 중…' : '변경하기'}
                </Button>
              </DialogFooter>
            </form>
          )}
        </DialogContent>
      </Dialog>
      <Dialog
        open={!!confirmation}
        onOpenChange={(open) => {
          if (!open && !busy) setConfirmation(null);
        }}
      >
        <DialogContent
          className="companyDialog"
          onCloseAutoFocus={restoreFocus}
        >
          <DialogTitle>
            {confirmation?.action === 'resend'
              ? '초대장을 다시 보낼까요?'
              : '초대를 취소할까요?'}
          </DialogTitle>
          <DialogDescription>
            기존 초대 링크는 사용할 수 없어요.
          </DialogDescription>
          {error && (
            <p role="alert" className="companyError">
              {error}
            </p>
          )}
          <DialogFooter>
            <Button
              variant="outline"
              disabled={busy}
              onClick={() => setConfirmation(null)}
            >
              돌아가기
            </Button>
            <Button
              disabled={busy}
              onClick={async () => {
                if (!confirmation || busy) return;
                setBusy(true);
                setError('');
                try {
                  await mutate(
                    path +
                      '/admin-invitations/' +
                      confirmation.invite.id +
                      (confirmation.action === 'resend' ? '/resend' : ''),
                    confirmation.action === 'resend' ? 'POST' : 'DELETE',
                    confirmation.action === 'resend'
                      ? { requestId: operation.current }
                      : undefined,
                  );
                  setConfirmation(null);
                } catch (error) {
                  setError(
                    error instanceof Error
                      ? error.message
                      : '처리하지 못했어요.',
                  );
                } finally {
                  setBusy(false);
                }
              }}
            >
              {busy
                ? '처리 중…'
                : confirmation?.action === 'resend'
                  ? '다시 보내기'
                  : '초대 취소'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </section>
  );
}
function InviteDialog({
  open,
  onOpenChange,
  restoreFocus,
  submit,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  restoreFocus: (event: Event) => void;
  submit: (emails: string[]) => Promise<void>;
}) {
  const [emails, setEmails] = useState<string[]>([]),
    [input, setInput] = useState(''),
    [busy, setBusy] = useState(false),
    [error, setError] = useState('');
  const inputRef = useRef<HTMLInputElement>(null);
  function add(value: string) {
    setEmails((current) => [
      ...new Set([
        ...current,
        ...value
          .split(/[,\n;]+/)
          .map((s) => s.trim().toLowerCase())
          .filter(Boolean),
      ]),
    ]);
    setInput('');
    setError('');
  }
  return (
    <Dialog
      open={open}
      onOpenChange={(value) => {
        if (!busy) onOpenChange(value);
      }}
    >
      <DialogContent
        className="companyDialog"
        onCloseAutoFocus={restoreFocus}
        onOpenAutoFocus={(event) => {
          event.preventDefault();
          inputRef.current?.focus();
        }}
      >
        <DialogTitle>관리자 초대</DialogTitle>
        <DialogDescription>
          이메일을 쉼표로 구분해 여러 명을 초대하세요.
        </DialogDescription>
        <form
          onSubmit={async (e) => {
            e.preventDefault();
            if (busy) return;
            const all = [
              ...new Set([
                ...emails,
                ...input
                  .split(/[,\n;]+/)
                  .map((s) => s.trim().toLowerCase())
                  .filter(Boolean),
              ]),
            ];
            setEmails(all);
            setInput('');
            if (
              !all.length ||
              all.length > 50 ||
              all.some((s) => !validEmail(s))
            ) {
              setError(
                all.length > 50
                  ? '한 번에 50명까지 초대할 수 있어요.'
                  : '이메일 주소를 확인해 주세요.',
              );
              inputRef.current?.focus();
              return;
            }
            setBusy(true);
            setError('');
            try {
              await submit(all);
              setEmails([]);
              onOpenChange(false);
            } catch (error) {
              setError(
                error instanceof Error
                  ? error.message
                  : '초대장을 보내지 못했어요.',
              );
            } finally {
              setBusy(false);
            }
          }}
        >
          <label className="companyInputLabel" htmlFor="invite-emails">
            초대할 이메일
          </label>
          <div className="companyEmailChips">
            {emails.map((address) => (
              <span key={address} data-invalid={!validEmail(address)}>
                {address}
                <button
                  type="button"
                  aria-label={address + ' 삭제'}
                  disabled={busy}
                  onClick={() => {
                    setEmails((v) => v.filter((s) => s !== address));
                    inputRef.current?.focus();
                  }}
                >
                  <X size={13} />
                </button>
              </span>
            ))}
            <input
              ref={inputRef}
              id="invite-emails"
              inputMode="email"
              autoComplete="off"
              value={input}
              disabled={busy}
              placeholder="name@company.com"
              onChange={(e) => {
                const value = e.target.value;
                if (value.includes(',')) add(value);
                else setInput(value);
              }}
              onPaste={(e) => {
                const text = e.clipboardData.getData('text');
                if (/[,\n;]/.test(text)) {
                  e.preventDefault();
                  add(input + text);
                }
              }}
              onKeyDown={(e) => {
                if (e.key === 'Enter' && input.trim()) {
                  e.preventDefault();
                  add(input);
                }
                if (e.key === 'Backspace' && !input && emails.length)
                  setEmails((v) => v.slice(0, -1));
              }}
            />
          </div>
          <p className="companyFieldHelp">
            가입 링크를 각 이메일로 보내드려요. 최대 50명.
          </p>
          {error && (
            <p role="alert" className="companyError">
              {error}
            </p>
          )}
          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              disabled={busy}
              onClick={() => onOpenChange(false)}
            >
              취소
            </Button>
            <Button disabled={busy || (!emails.length && !input.trim())}>
              <MailPlus size={15} />
              {busy
                ? '초대 준비 중…'
                : `${emails.length + (input.trim() ? 1 : 0)}명 초대`}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
