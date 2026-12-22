/// <reference types="vite/client" />
import { label } from './Guide';
import { useState, useEffect } from 'react';

type Story = {
  id: string;
  title: string;
  name: string;
  exportName?: string;
  importPath: string;
};
const catalog =
  Object.values(
    import.meta.glob<{ name: string; group: string; nested?: string[] }[]>(
      './generated/index.json',
      { eager: true, import: 'default' },
    ),
  )[0] ?? [];
const nested = new Map(
  catalog.map((x) => [x.group + '/' + x.name, x.nested ?? []]),
);
const parts = (story: Story) =>
  nested.get(story.title.split('/').at(-1) + '/' + story.exportName) ?? [];
const keywords: Record<string, string> = {
  Sidebar: '사이드바',
  Header: '헤더',
  Shell: '레이아웃',
  Report: '보고서',
  Editor: '편집기',
  Dialog: '대화상자 모달',
  Menu: '메뉴',
  Board: '보드',
  Calendar: '일정 달력',
  Document: '문서',
  Notification: '알림',
  Profile: '프로필',
  Search: '검색',
  Chart: '차트',
  Employee: '직원',
  Learner: '학습자',
  Comment: '댓글',
  Review: '검토',
  Mail: '메일',
  Upload: '업로드',
  Course: '강좌',
  Table: '표',
  Password: '비밀번호',
  Skeleton: '로딩',
  Error: '오류',
  Omok: '오목이',
  Toolbar: '도구 모음',
  Dashboard: '대시보드',
};
export function Directory() {
  const [items, setItems] = useState<Story[]>([]);
  const [search, setSearch] = useState('');
  const [group, setGroup] = useState('');
  useEffect(() => {
    const controller = new AbortController();
    fetch('./index.json', { signal: controller.signal })
      .then((r) => r.json())
      .then((index: { entries: Record<string, Story> }) =>
        setItems(
          Object.values(index.entries).filter((s) =>
            s.importPath.includes('/generated/'),
          ),
        ),
      )
      .catch(() => {});
    return () => controller.abort();
  }, []);
  const groups = [...new Set(items.map((s) => s.title))];
  const query = search.toLowerCase().trim();
  const visible = items.filter(
    (x) =>
      (!group || group === x.title) &&
      [
        x.name,
        x.title,
        x.exportName,
        label(x.exportName ?? ''),
        ...parts(x),
        ...Object.entries(keywords)
          .filter(([word]) => x.exportName?.includes(word))
          .map(([, text]) => text),
      ].some((value) => value?.toLowerCase().includes(query)),
  );
  return (
    <section className="story-directory">
      <h2>
        업무별 컴포넌트 <small>{items.length}개</small>
      </h2>
      <p>
        실제 화면에 쓰이는 컴포넌트를 가상 데이터로 살펴봅니다. 서버 연결이
        필요한 화면에는 대기·권한·오류 상태가 표시될 수 있습니다.
      </p>
      <div>
        <input
          type="search"
          aria-label="컴포넌트 찾기"
          placeholder="이름 또는 업무 검색"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
        />
        <select
          aria-label="업무 영역"
          value={group}
          onChange={(e) => setGroup(e.target.value)}
        >
          <option value="">전체 영역</option>
          {groups.map((t) => (
            <option key={t} value={t}>
              {t.split('/').at(-1)}
            </option>
          ))}
        </select>
      </div>
      <div className="business-list">
        {groups.map((t) => {
          const entries = visible.filter((x) => x.title === t);
          return (
            entries.length > 0 && (
              <details key={t} open={!!search || !!group}>
                <summary>
                  {t.split('/').at(-1)} <small>{entries.length}</small>
                </summary>
                {entries.map((x) => (
                  <a
                    key={x.id}
                    href={
                      (location.pathname.startsWith('/storybook/')
                        ? './index.html'
                        : './') +
                      '?path=/story/' +
                      encodeURIComponent(x.id)
                    }
                    target="_top"
                  >
                    {label(x.exportName ?? '') ? (
                      <>
                        {label(x.exportName ?? '')}{' '}
                        <small>{x.exportName}</small>
                      </>
                    ) : (
                      x.name
                    )}
                    {query &&
                      parts(x).some((n) => n.toLowerCase().includes(query)) && (
                        <small>
                          포함 ·{' '}
                          {parts(x)
                            .filter((n) => n.toLowerCase().includes(query))
                            .join(', ')}
                        </small>
                      )}
                  </a>
                ))}
              </details>
            )
          );
        })}
      </div>
      {items.length > 0 && !visible.length && <p>일치하는 항목이 없습니다.</p>}
    </section>
  );
}
