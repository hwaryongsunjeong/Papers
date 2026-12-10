'use client';

import { subscribe, useStored } from '@/features/workspace/hooks/useStored';
import { useEffect, useRef, useState, useSyncExternalStore } from 'react';

import { useRouter } from 'next/navigation';
import { sampleName, sampleIds } from '@/features/home/__fixtures__/sample';
import { templateSearchText } from '@/features/catalog/utils/templateCatalog';
import { useBoardDocuments } from '@/features/documents/hooks/useBoardDocuments';

import { customTemplateSearchEntries } from '@/features/catalog/utils/customTemplateSearch';

import { customLibrarySnapshot } from '@/features/search/utils/customLibrarySnapshot';
import { emptyCustomLibrary } from '@/features/search/__fixtures__/discovery';
import { entries } from '@/features/search/__fixtures__/discovery';
import { snippets } from '@/features/search/__fixtures__/discovery';
import { metadata } from '@/features/search/__fixtures__/discovery';
import { kinds } from '@/features/search/__fixtures__/discovery';
import { Selection } from '@/features/search/__fixtures__/discovery';
export function usePreviewSearchState({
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

  return {
    initial,
    filters,
    router,
    input,
    q,
    setQ,
    selection,
    setSelection,
    recent,
    setRecent,
    showRecent,
    setShowRecent,
    demo,
    puzzle,
    prototype,
    local,
    customRaw,
    customLibrary,
    visibleSpaces,
    nameOfSpace,
    docSets,
    query,
    source,
    from,
    to,
    matches,
    found,
    recentMatches,
    urlFor,
    changeFilter,
    submit,
  };
}
export type PreviewSearchState = ReturnType<typeof usePreviewSearchState>;
