'use client';
import { useApiMutation } from '@/lib/api/use-api-mutation';
import { markNotifications } from '../api/notifications';
import { searchClassNames } from '@/features/search/components/searchStyles';

import { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { Bell, Search as SearchIcon } from 'lucide-react';
import { useProduct } from '@/providers/ProductProvider';
import { Workspace } from '@/features/workspace/components/UI';
import { Button } from '@/components/ui';

export const notificationLabels = {
  'review-request': '검토 요청',
  approve: '확정',
  reject: '반려',
  comment: '댓글',
};
export function ServerNotifications() {
  const product = useProduct()!;
  const [tab, setTab] = useState('전체');
  const mutation = useApiMutation({
    mutationFn: markNotifications,
    invalidate: () => [['private', product.account.user!.id]],
    errorToast: false,
  });
  const busy = mutation.isPending;
  const error = mutation.error?.message ?? '';
  const router = useRouter();
  const unread = product.notifications.filter((n) => !n.readAt);
  const shown = product.notifications
    .filter(
      (n) =>
        tab === '전체' ||
        (tab === '안 읽음' ? !n.readAt : notificationLabels[n.kind] === tab),
    )
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  async function mark(ids: string[]) {
    mutation.reset();
    try {
      await mutation.mutateAsync(ids);
      return true;
    } catch {
      return false;
    }
  }
  return (
    <Workspace title="알림" className="w-full max-w-[1040px] self-center">
      <div className={searchClassNames('notificationHeading')}>
        <div>
          <p>안 읽은 알림 {unread.length}건</p>
        </div>
        <Button
          variant="outline"
          disabled={busy || !unread.length}
          onClick={() => void mark(unread.map((n) => n.id))}
        >
          모두 읽음으로 표시
        </Button>
      </div>
      <div
        className={searchClassNames('discoveryFilterChips notificationFilters')}
        role="group"
        aria-label="알림 유형"
      >
        {['전체', '안 읽음', ...Object.values(notificationLabels)].map(
          (value) => (
            <button
              key={value}
              aria-pressed={tab === value}
              onClick={() => setTab(value)}
            >
              {value}
            </button>
          ),
        )}
      </div>
      {error && <p role="alert">{error}</p>}
      <section
        className={searchClassNames('notificationList')}
        aria-label="알림 목록"
      >
        <ul>
          {shown.map((n) => (
            <li key={n.id}>
              <Link
                href={`/spaces/${n.spaceId}/docs/${n.documentId}`}
                className={searchClassNames('notificationRow')}
                data-read={!!n.readAt}
                onClick={(e) => {
                  e.preventDefault();
                  if (!busy)
                    void mark([n.id]).then((ok) => {
                      if (ok)
                        router.push(
                          `/spaces/${n.spaceId}/docs/${n.documentId}`,
                        );
                    });
                }}
              >
                <span className={searchClassNames('notificationIcon')}>
                  <Bell size={18} />
                </span>
                <div className={searchClassNames('notificationCopy')}>
                  <div>
                    <span className={'notificationKind'}>
                      {notificationLabels[n.kind]}
                    </span>
                    <time>{new Date(n.createdAt).toLocaleString('ko-KR')}</time>
                  </div>
                  <h4>{n.title || '제목 없음'}</h4>
                  <p>{product.spaces.find((s) => s.id === n.spaceId)?.name}</p>
                </div>
                <span
                  className={searchClassNames('notificationUnread')}
                  aria-label={n.readAt ? '읽음' : '읽지 않음'}
                />
              </Link>
            </li>
          ))}
        </ul>
        {!shown.length && (
          <div className={searchClassNames('discoveryEmpty')}>
            <Bell size={30} />
            <h2>새 알림이 없어요</h2>
            <p>문서 검토와 댓글 소식을 여기에서 확인할 수 있어요.</p>
          </div>
        )}
      </section>
    </Workspace>
  );
}
export function ServerSearch({ initial }: { initial: string }) {
  const product = useProduct()!;
  const router = useRouter();
  const [query, setQuery] = useState(initial),
    [submitted, submit] = useState(initial),
    [kind, setKind] = useState('전체'),
    [space, setSpace] = useState('');
  const entries = product.spaces
    .flatMap((s) =>
      s.docs.map((d) => ({
        id: d.id,
        title: d.title || '제목 없음',
        body: d.body,
        kind: '문서',
        space: s.id,
        spaceName: s.name,
        href: `/spaces/${s.id}/docs/${d.id}`,
      })),
    )
    .concat(
      ['templates', 'blocks'].flatMap((k) =>
        product[k as 'templates' | 'blocks'].map((c) => ({
          id: c.id,
          title: c.name,
          body: c.description,
          kind: k === 'templates' ? '템플릿' : '블록',
          space: c.spaceId,
          spaceName: product.spaces.find((s) => s.id === c.spaceId)?.name ?? '',
          href: `/spaces/${c.spaceId}/${k}?q=${encodeURIComponent(c.id)}`,
        })),
      ),
    );
  // Keep each space's authorized occurrence until after filtering, so shared
  // system/company forms still appear when any of their spaces is selected.
  const seen = new Set<string>();
  const results = entries
    .filter(
      (e) =>
        (kind === '전체' || e.kind === kind) &&
        (!space || e.space === space) &&
        (e.title + ' ' + e.body)
          .toLocaleLowerCase()
          .includes(submitted.trim().toLocaleLowerCase()),
    )
    .filter((entry) => {
      const key = entry.kind + ':' + entry.id;
      if (seen.has(key)) return false;
      seen.add(key);
      return true;
    });
  return (
    <Workspace title="통합 검색" className={searchClassNames('searchPage')}>
      <form
        className={searchClassNames('discoverySearchForm')}
        role="search"
        onSubmit={(e) => {
          e.preventDefault();
          submit(query);
          router.replace('/search?q=' + encodeURIComponent(query));
        }}
      >
        <SearchIcon size={18} />
        <input
          className={'w-full outline-none'}
          aria-label="검색어"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="문서 제목·본문, 양식 이름 검색"
        />
        <button type="submit" className={searchClassNames('searchSubmit')}>
          검색
        </button>
      </form>
      <div
        className={
          searchClassNames('searchTabs') +
          ' mt-4 [&>select]:ml-auto [&>select]:rounded-lg [&>select]:border-0 [&>select]:bg-muted [&>select]:p-2'
        }
      >
        {['전체', '문서', '템플릿', '블록'].map((k) => (
          <button key={k} aria-pressed={k === kind} onClick={() => setKind(k)}>
            {k}
          </button>
        ))}
        <select
          aria-label="부서"
          value={space}
          onChange={(e) => setSpace(e.target.value)}
        >
          <option value="">전체 부서</option>
          {product.spaces.map((s) => (
            <option key={s.id} value={s.id}>
              {s.name}
            </option>
          ))}
        </select>
      </div>
      <p className={'my-4 text-sm text-muted-foreground'}>
        접근 가능한 부서의 문서와 양식 {results.length}건
      </p>
      <div className={'grid divide-y divide-border'}>
        {results.map((e) => (
          <Link
            key={e.space + e.kind + e.id}
            href={e.href}
            className={
              searchClassNames('discoveryResult') +
              ' flex-col items-start! gap-1!'
            }
          >
            <small className={'text-muted-foreground'}>
              {e.spaceName} · {e.kind}
            </small>
            <h2 className="m-0">{e.title}</h2>
            <p className={'mt-2 line-clamp-2 text-sm text-muted-foreground'}>
              {e.body}
            </p>
          </Link>
        ))}
      </div>
      {!results.length && (
        <p className={searchClassNames('searchEmpty')}>
          검색 조건에 맞는 결과가 없어요.
        </p>
      )}
    </Workspace>
  );
}
