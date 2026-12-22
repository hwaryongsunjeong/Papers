import { useState, useEffect } from 'react';

type Story = {
  id: string;
  title: string;
  name: string;
  exportName?: string;
  importPath: string;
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
      [x.name, x.title, x.exportName].some((value) =>
        value?.toLowerCase().includes(query),
      ),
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
                    href={'./?path=/story/' + encodeURIComponent(x.id)}
                    target="_top"
                  >
                    {x.name}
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
