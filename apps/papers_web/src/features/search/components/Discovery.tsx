'use client';
import { readRaw } from '@/lib/storage/preview-store';
import { useProduct } from '@/features/workspace/model/ProductProvider';
import { ServerNotifications, ServerSearch } from './ServerDiscovery';
import { Button } from '@/components/ui/button';
import {
  BarChart3,
  Bell,
  Check,
  FileText,
  LayoutTemplate,
  MessageCircle,
  Search as SearchIcon,
  Undo2,
  UserRound,
  Users,
  X,
} from 'lucide-react';
import { subscribe, useStored } from '@/features/workspace/model/useStored';
import {
  Fragment,
  useEffect,
  useRef,
  useState,
  useSyncExternalStore,
} from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { sampleName, sampleIds } from '@/features/home/model/sample';
import { templateSearchText } from '@/features/catalog/model/templateCatalog';
import { useBoardDocuments } from '@/features/documents/model/documentCatalog';
import { Workspace } from '@/features/workspace/components/UI';
import {
  blocks,
  people,
  templateCatalog,
} from '@/features/workspace/model/fixtures';
import { readSpace } from '@/features/spaces/model/spacePreview';
import { customTemplateSearchEntries } from '@/features/catalog/model/customTemplateSearch';
import {
  initialReadNotifications,
  notificationCatalog,
} from '@/features/workspace/model/notificationCatalog';
import '@/styles/discovery.css';
import { moveGroupFocus } from '@/features/search/model/discoveryKeyboard';

function customLibrarySnapshot() {
  const localName = readSpace()?.name ?? null;
  const spaces = localName === null ? sampleIds : [...sampleIds, 'local'];
  return JSON.stringify({
    localName,
    templates: customTemplateSearchEntries(spaces, (key) => readRaw(key)),
  });
}
const emptyCustomLibrary = '{"localName":null,"templates":[]}';
const entries = [
  ['문서', '11월 5주차 주간 보고', '/spaces/demo/docs/demo'],
  [
    '문서',
    '로딩 시간 최적화 개선 보고',
    '/spaces/demo/docs/' + encodeURIComponent('로딩 시간 최적화 개선 보고'),
  ],
  [
    '문서',
    '서버 점검 결과 보고',
    '/spaces/block-puzzle/docs/' + encodeURIComponent('서버 점검 결과 보고'),
  ],
  ['보고서', '11월 4주 유저 반응 보고서', '/spaces/demo/reports/week4'],
  ...blocks.map((t) => [
    '블록',
    t,
    '/spaces/demo/blocks?q=' + encodeURIComponent(t),
  ]),
  ...people.map((t) => ['구성원', t, '/spaces/demo/members']),
  ...templateCatalog.map((t) => [
    '템플릿',
    t.name,
    '/spaces/demo/templates?q=' + encodeURIComponent(t.id),
  ]),
];
const snippets: Record<string, string> = {
  '로딩 시간 최적화 개선 보고':
    '첫 화면 진입 기준 평균 로딩 시간이 4.1초에서 2.6초로 줄었다. 저사양 기기는 추가 측정이 필요하다.',
  '11월 5주차 주간 보고':
    '이번 주 이슈: 로딩 시간 관련 부정 리뷰가 늘었고, 개선안은 검토 중이다.',
  '서버 점검 결과 보고':
    '점검 이후 로딩 시간이 일시적으로 길어졌다는 문의가 접수되었다.',
  '11월 4주 유저 반응 보고서':
    '급상승 부정 속성 1위: 로딩 시간 (지난주 14건 → 이번 주 33건)',
  '개선 보고':
    '문제 상황, 원인 분석, 개선안 순서로 정리해요. 로딩 시간 같은 성능 이슈에 쓰기 좋아요.',
};
const metadata: Record<
  string,
  { iso: string; display: string; author: string }
> = {
  '로딩 시간 최적화 개선 보고': {
    iso: '2026-12-01T09:40:00+09:00',
    display: '12/1 오전 9:40',
    author: '안지호',
  },
  '11월 5주차 주간 보고': {
    iso: '2026-11-30T09:00:00+09:00',
    display: '11/30',
    author: '안지호',
  },
  '11월 4주 유저 반응 보고서': {
    iso: '2026-11-27T18:00:00+09:00',
    display: '11/27',
    author: '자동 생성',
  },
  '서버 점검 결과 보고': {
    iso: '2026-11-19T09:00:00+09:00',
    display: '11/19',
    author: '이세준',
  },
};
function highlight(text: string, query: string) {
  if (!query) return text;
  const escaped = query.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  return text.split(new RegExp('(' + escaped + ')', 'gi')).map((part, i) =>
    i % 2 ? (
      <strong className="searchMatch" key={i}>
        {part}
      </strong>
    ) : (
      part
    ),
  );
}
const kinds = ['전체', '문서', '보고서', '템플릿', '블록', '구성원'];
type Selection = { tab: string; space: string; status: string; sort: string };
function PreviewSearch({
  initial,
  filters = {},
}: {
  initial: string;
  filters?: Record<string, string | undefined>;
}) {
  const router = useRouter();
  const input = useRef<HTMLInputElement>(null);
  const [q, setQ] = useState(initial);
  const [selection, setSelection] = useState<Selection>({
    tab: kinds.includes(filters.tab ?? '') ? filters.tab! : '전체',
    space: filters.space || '',
    status: filters.status || '',
    sort: filters.sort === '이름순' ? '이름순' : '최근 수정순',
  });
  const [recent, setRecent] = useStored<string[]>('recent-searches', []);
  const [showRecent, setShowRecent] = useState(false);
  const demo = useBoardDocuments('demo'),
    puzzle = useBoardDocuments('block-puzzle'),
    prototype = useBoardDocuments('prototype'),
    local = useBoardDocuments('local');
  const customRaw = useSyncExternalStore(
    subscribe,
    customLibrarySnapshot,
    () => emptyCustomLibrary,
  );
  const customLibrary = JSON.parse(customRaw) as {
    localName: string | null;
    templates: ReturnType<typeof customTemplateSearchEntries>;
  };
  const visibleSpaces =
    customLibrary.localName === null ? sampleIds : [...sampleIds, 'local'];
  const nameOfSpace = (id: string) =>
    id === 'local' ? customLibrary.localName || '내 부서' : sampleName(id);
  const docSets: Record<string, typeof demo> = {
    demo,
    'block-puzzle': puzzle,
    prototype,
    local,
  };
  const query = q.trim();
  const source = entries.map(([kind, title, url]) => {
    const spaceId = url.split('/')[2];
    const id = decodeURIComponent(url.split('/')[4] ?? '');
    const doc =
      kind === '문서' ? docSets[spaceId]?.find((d) => d.id === id) : undefined;
    return {
      kind,
      title: doc?.title ?? title,
      url,
      snippet: snippets[title] ?? '',
      status:
        doc?.status ??
        (title === '서버 점검 결과 보고'
          ? '확정'
          : title === '11월 5주차 주간 보고'
            ? '작성한 문서'
            : ''),
      spaceId,
      date: metadata[title] ? Date.parse(metadata[title].iso) : 0,
      searchText:
        kind === '템플릿' ? templateSearchText(title) : (doc?.title ?? title),
      meta: metadata[title] as (typeof metadata)[string] | undefined,
    };
  });
  for (const spaceId of visibleSpaces)
    for (const doc of docSets[spaceId] ?? []) {
      const url =
        '/spaces/' +
        encodeURIComponent(spaceId) +
        '/docs/' +
        encodeURIComponent(doc.id);
      if (source.some((row) => row.url === url)) continue;
      source.push({
        kind: '문서',
        title: doc.title,
        url,
        snippet: '',
        status: doc.status,
        spaceId,
        date: 0,
        searchText: doc.title,
        meta: undefined,
      });
    }
  const from = filters.from ? Date.parse(filters.from + 'T00:00:00+09:00') : 0;
  const to = filters.to ? Date.parse(filters.to + 'T23:59:59+09:00') : Infinity;
  const matches = [
    ...source,
    ...customLibrary.templates.map((item) => ({ ...item, meta: undefined })),
  ].filter(
    (row) =>
      visibleSpaces.includes(row.spaceId) &&
      (row.searchText + ' ' + row.snippet)
        .toLocaleLowerCase()
        .includes(
          (row.kind === '템플릿'
            ? query.replace(/\s*템플릿$/, '')
            : query
          ).toLocaleLowerCase(),
        ) &&
      (!selection.space || row.spaceId === selection.space) &&
      (!selection.status || row.status === selection.status) &&
      (!filters.from || row.date >= from) &&
      (!filters.to || row.date <= to),
  );
  const found = matches
    .filter((row) => selection.tab === '전체' || row.kind === selection.tab)
    .sort((a, b) =>
      selection.sort === '이름순'
        ? a.title.localeCompare(b.title, 'ko')
        : b.date - a.date,
    );
  const recentMatches = recent
    .filter(
      (value) =>
        value !== query &&
        value.toLocaleLowerCase().includes(query.toLocaleLowerCase()),
    )
    .slice(0, 5);
  const urlFor = (term: string, next = selection) => {
    const params = new URLSearchParams({ q: term.trim() });
    for (const [key, value] of Object.entries(next))
      if (value) params.set(key, value);
    if (filters.from) params.set('from', filters.from);
    if (filters.to) params.set('to', filters.to);
    return '/search?' + params;
  };
  const changeFilter = (patch: Partial<Selection>) => {
    const next = { ...selection, ...patch };
    setSelection(next);
    setShowRecent(false);
    window.history.replaceState(null, '', urlFor(q, next));
  };
  const submit = (term = q) => {
    if (term.trim())
      setRecent((current) =>
        [
          term.trim(),
          ...current.filter((value) => value !== term.trim()),
        ].slice(0, 8),
      );
    setShowRecent(false);
    router.push(urlFor(term));
  };
  useEffect(() => {
    const key = (event: KeyboardEvent) => {
      const editable =
        event.target instanceof Element &&
        event.target.closest('input,textarea,select,[contenteditable="true"]');
      if (event.key === '/' && !editable) {
        event.preventDefault();
        input.current?.focus();
        setShowRecent(true);
      }
    };
    window.addEventListener('keydown', key);
    return () => window.removeEventListener('keydown', key);
  }, []);
  return (
    <Workspace title="통합 검색">
      <form
        className="discoverySearchForm"
        action="/search"
        onSubmit={(event) => {
          event.preventDefault();
          submit();
        }}
        onBlur={(event) => {
          if (!event.currentTarget.contains(event.relatedTarget))
            setShowRecent(false);
        }}
      >
        <SearchIcon size={20} />
        <input
          ref={input}
          autoFocus={!initial}
          type="search"
          name="q"
          aria-label="검색어"
          autoComplete="off"
          value={q}
          placeholder="문서, 템플릿, 보고서 검색"
          onChange={(e) => {
            setQ(e.target.value);
            setShowRecent(true);
          }}
          onFocus={() => setShowRecent(true)}
          onKeyDown={(e) => {
            if (e.key === 'Escape') {
              e.preventDefault();
              if (showRecent) setShowRecent(false);
              else router.push('/');
            }
            if (e.key === 'ArrowDown' && recentMatches.length) {
              e.preventDefault();
              document
                .querySelector<HTMLButtonElement>('.discoveryRecent button')
                ?.focus();
            }
          }}
        />
        <button
          className="searchClose"
          type="button"
          onClick={() => router.push('/')}
        >
          <span>Esc로 닫기</span>
          <X size={16} />
        </button>
        <button className="sr-only" type="submit">
          검색
        </button>
        {showRecent && recentMatches.length > 0 && (
          <div className="discoveryRecent">
            <p>최근 검색</p>
            {recentMatches.map((term) => (
              <button
                type="button"
                key={term}
                onClick={() => {
                  setQ(term);
                  submit(term);
                }}
              >
                <SearchIcon size={14} />
                {term}
              </button>
            ))}
          </div>
        )}
      </form>
      <div className="discoverySearchControls">
        <div
          className="discoveryFilterChips"
          role="group"
          aria-label="검색 유형"
          onKeyDown={moveGroupFocus}
        >
          {kinds.map((kind) => (
            <button
              type="button"
              aria-pressed={selection.tab === kind}
              key={kind}
              onClick={() => changeFilter({ tab: kind })}
            >
              {kind}{' '}
              <span>
                {
                  matches.filter((row) => kind === '전체' || row.kind === kind)
                    .length
                }
              </span>
            </button>
          ))}
        </div>
        <div className="discoverySearchFilters">
          <select
            aria-label="부서 필터"
            value={selection.space}
            onChange={(e) => changeFilter({ space: e.target.value })}
          >
            <option value="">모든 부서</option>
            {visibleSpaces.map((id) => (
              <option value={id} key={id}>
                {nameOfSpace(id)}
              </option>
            ))}
          </select>
          <select
            aria-label="상태 필터"
            value={selection.status}
            onChange={(e) => changeFilter({ status: e.target.value })}
          >
            <option value="">상태</option>
            {['작성한 문서', '검토대기', '확정', '반려'].map((value) => (
              <option key={value}>{value}</option>
            ))}
          </select>
          <select
            aria-label="검색 결과 정렬"
            value={selection.sort}
            onChange={(e) => changeFilter({ sort: e.target.value })}
          >
            <option>최근 수정순</option>
            <option>이름순</option>
          </select>
        </div>
      </div>
      <section
        className="discoveryResults"
        aria-label={'검색 결과 ' + found.length + '개'}
      >
        {found.length ? (
          <ul>
            {found.map(
              ({ kind, title, url, spaceId, status, snippet, meta }) => {
                const Icon =
                  kind === '보고서'
                    ? BarChart3
                    : kind === '템플릿'
                      ? LayoutTemplate
                      : kind === '구성원'
                        ? UserRound
                        : FileText;
                return (
                  <li key={kind + ':' + url + ':' + title}>
                    <Link className="discoveryResult" href={url}>
                      <span className="discoveryItemIcon">
                        <Icon size={17} />
                      </span>
                      <div>
                        <h2>
                          {highlight(title, query)}
                          {kind === '템플릿' && ' 템플릿'}
                        </h2>
                        {snippet && <p>{highlight(snippet, query)}</p>}
                        <div className="discoveryResultMeta">
                          <span>
                            {kind === '템플릿'
                              ? '템플릿'
                              : nameOfSpace(spaceId)}
                          </span>
                          <span className="discoveryStatus">
                            {status ||
                              (kind === '보고서'
                                ? '유저 반응'
                                : kind === '템플릿'
                                  ? templateCatalog.find(
                                      (item) => item.name === title,
                                    )?.label || '내 템플릿'
                                  : kind)}
                          </span>
                          {meta && (
                            <>
                              <span>{meta.author}</span>
                              <span>
                                ·{' '}
                                <time dateTime={meta.iso}>{meta.display}</time>
                              </span>
                            </>
                          )}
                        </div>
                      </div>
                    </Link>
                  </li>
                );
              },
            )}
          </ul>
        ) : (
          <div className="discoveryEmpty">
            <SearchIcon size={30} />
            <h2>
              {query ? `'${query}'에 맞는 결과가 없어요` : '검색 결과가 없어요'}
            </h2>
            <p>검색어의 철자를 확인하거나 다른 단어로 검색해 보세요.</p>
          </div>
        )}
      </section>
      <p className="discoverySearchNote">
        내가 볼 수 있는 부서와 문서만 검색돼요.
      </p>
    </Workspace>
  );
}
const notificationIcons = {
  review: UserRound,
  comment: MessageCircle,
  rejected: Undo2,
  member: Users,
  report: BarChart3,
  confirmed: Check,
};
function PreviewNotifications() {
  const [read, setRead] = useStored<number[]>('read', initialReadNotifications);
  const [tab, setTab] = useState('전체');
  const unread = notificationCatalog.filter(
    (item) => !read.includes(item.id),
  ).length;
  const shown = notificationCatalog.filter(
    (item) =>
      tab === '전체' ||
      (tab === '안 읽음' && !read.includes(item.id)) ||
      item.filter === tab,
  );
  return (
    <Workspace title="알림">
      <div className="notificationHeading">
        <div>
          <small>계정</small>
          <h2>알림</h2>
          <p>안 읽은 알림 {unread}건</p>
        </div>
        <div>
          <Button
            variant="outline"
            disabled={!unread}
            onClick={() =>
              setRead((current) => [
                ...new Set([
                  ...current,
                  ...notificationCatalog.map((item) => item.id),
                ]),
              ])
            }
          >
            모두 읽음으로 표시
          </Button>
          <Button variant="outline" asChild>
            <Link href="/me?tab=notifications">알림 설정</Link>
          </Button>
        </div>
      </div>
      <div
        className="discoveryFilterChips notificationFilters"
        role="group"
        aria-label="알림 유형"
        onKeyDown={moveGroupFocus}
      >
        {[
          '전체',
          '안 읽음',
          '검토 요청',
          '확정 · 반려',
          '유저 반응 보고서',
          '구성원',
        ].map((value) => (
          <button
            type="button"
            key={value}
            aria-pressed={tab === value}
            onClick={() => setTab(value)}
          >
            {value}
            {value === '안 읽음' && ' ' + unread}
          </button>
        ))}
      </div>
      <section className="notificationList" aria-label="알림 목록">
        {shown.length ? (
          ['오늘', '이번 주', '지난주'].map((group) => {
            const items = shown.filter((item) => item.group === group);
            if (!items.length) return null;
            return (
              <Fragment key={group}>
                <h3>{group}</h3>
                <ul>
                  {items.map((item) => {
                    const Icon = notificationIcons[item.tone];
                    return (
                      <li key={item.id}>
                        <Link
                          className="notificationRow"
                          data-read={read.includes(item.id)}
                          href={item.href}
                          onClick={(event) => {
                            if (
                              !setRead((current) => [
                                ...new Set([...current, item.id]),
                              ])
                            )
                              event.preventDefault();
                          }}
                        >
                          <span className={'notificationIcon ' + item.tone}>
                            <Icon size={18} />
                          </span>
                          <div className="notificationCopy">
                            <div>
                              <span className={'notificationKind ' + item.tone}>
                                {item.kind}
                              </span>
                              <time>{item.time}</time>
                            </div>
                            <h4>{item.title}</h4>
                            <p>{item.description}</p>
                          </div>
                          {item.action && (
                            <span className="notificationActionLabel">
                              {item.action}
                            </span>
                          )}
                          <span
                            className="notificationUnread"
                            aria-label={
                              read.includes(item.id) ? '읽음' : '읽지 않음'
                            }
                          />
                        </Link>
                      </li>
                    );
                  })}
                </ul>
              </Fragment>
            );
          })
        ) : (
          <div className="discoveryEmpty">
            <Bell size={30} />
            <h2>새 알림이 없어요</h2>
            <p>새로운 소식이 생기면 알려드릴게요.</p>
          </div>
        )}
      </section>
    </Workspace>
  );
}

export function Search(props: {
  initial: string;
  filters?: Record<string, string | undefined>;
}) {
  return useProduct() ? (
    <ServerSearch initial={props.initial} />
  ) : (
    <PreviewSearch {...props} />
  );
}
export function Notifications() {
  return useProduct() ? <ServerNotifications /> : <PreviewNotifications />;
}
