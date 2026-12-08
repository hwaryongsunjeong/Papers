'use client';
import { useApiMutation } from '@/lib/api/use-api-mutation';
import { saveCatalogItem, deleteCatalogItem } from '../api/catalog';

import { useProduct } from '@/features/workspace/model/ProductProvider';

import { findIndustryTemplate } from '@/features/catalog/utils/industryTemplates';

import { useStored } from '@/features/workspace/model/useStored';

import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';

import { findTemplate, templateId, templateSearchText } from '@/features/catalog/utils/templateCatalog';
import { blockGroups, blockSamples, blocks, templateCatalog } from '@/features/workspace/model/fixtures';
import { useCustomTemplates } from '@/features/catalog/hooks/useCustomTemplates';
import { customTemplate, libraryContent, type CustomTemplate } from '@/features/catalog/utils/customTemplates';

import { blockContent, documentContent } from '@/features/editor/utils/editorContent';
export function useLibraryState({
  base,
  space,
  kind,
  initialQuery,
}: {
  base: string;
  space: string;
  kind: 'templates' | 'blocks';
  initialQuery: string;
}) {
  const [mutationError, setMutationError] = useState('');

  const template = kind === 'templates';
  const product = useProduct();
  const invalidate = () => product?.account.user ? [['private', product.account.user.id]] : [];
  const saveMutation = useApiMutation({ mutationFn: saveCatalogItem, invalidate, errorToast: false });
  const deleteMutation = useApiMutation({ mutationFn: deleteCatalogItem, invalidate, errorToast: false });
  const deleting = deleteMutation.isPending;
  const [localCustom, saveLocal] = useCustomTemplates(space, kind);
  const remoteItems = product ? product[kind] : [];
  const custom = product
    ? remoteItems.map((item) => ({
        id: item.id,
        serverVersion: item.version,
        kind: (template ? 'template' : 'block') as 'template' | 'block',
        name: item.name,
        description: item.description,
        ...documentContent(item.content.blocks),
      }))
    : localCustom;
  async function saveItem(item: CustomTemplate) {
    if (!product)
      return saveLocal([
        ...localCustom.filter((entry) => entry.id !== item.id),
        item,
      ]);
    const existing = remoteItems.find((entry) => entry.id === item.id);
    const saved = await saveMutation.mutateAsync({
      space, kind, id: existing?.id,
      body: { name: item.name, description: item.description,
        category: existing?.category ?? '공통 업무',
        content: { schemaVersion: 1, blocks: item.sections?.flatMap(section => section.blocks) ?? [] },
        ...(existing ? { version: item.serverVersion ?? existing.version } : {}),
      },
    });
    select(saved.id);
    return true;
  }
  const [draft, setDraft] = useState<CustomTemplate | null>(null);
  const [q, setQ] = useState(
    template
      ? (findTemplate(initialQuery)?.name ?? initialQuery)
      : initialQuery,
  );
  const [search, setSearch] = useState(q);
  useEffect(() => {
    const timer = window.setTimeout(() => setQ(search), 200);
    return () => window.clearTimeout(timer);
  }, [search]);
  const [tab, setTab] = useState(template ? 'All' : '전체');
  const [chosen, select] = useState(
    template ? (findTemplate(initialQuery)?.id ?? '') : '',
  );
  const [initialSelection, setInitialSelection] = useState(initialQuery);
  const initialCustom =
    template || product ? customTemplate(custom, initialSelection) : undefined;
  // Browser storage hydrates after SSR; resolve deep links by stable custom ID.
  if (initialCustom) {
    setInitialSelection('');
    setQ(initialCustom.name);
    setSearch(initialCustom.name);
    select(initialCustom.id);
  }
  const [localStars, setStars] = useStored<string[]>(
    space + kind,
    space === 'demo' ? (template ? ['weekly-report'] : ['체크리스트']) : [],
  );
  const stars = product
    ? product.preferences.favorites
        .filter((item) => item.spaceId === space && item.kind === kind)
        .map((item) => item.id)
    : localStars;
  const starIds = template
    ? stars.map(
        (value) => customTemplate(custom, value)?.id ?? templateId(value),
      )
    : stars;
  const items = product
    ? remoteItems.map((item) => item.id)
    : template
      ? [
          ...templateCatalog.map((item) => item.id),
          ...custom.map((item) => item.id),
        ]
      : [...blocks, ...custom.map((item) => item.id)];
  const [localRecent, setRecentUsed] = useStored<string[]>(
    space + '/recent-' + kind,
    [],
  );
  const recentUsed = product
    ? product.preferences.recent
        .filter((item) => item.spaceId === space && item.kind === kind)
        .map((item) => item.id)
    : localRecent;
  const previewId = chosen || (template ? 'weekly-report' : blocks[0]);
  const chosenCustom = customTemplate(custom, previewId);
  const nameOf = (id: string) =>
    template
      ? (customTemplate(custom, id)?.name ?? findTemplate(id)?.name ?? id)
      : (customTemplate(custom, id)?.name ?? id);
  const query = q
    .trim()
    .replace(/\s*템플릿$/, '')
    .toLocaleLowerCase();
  const inTab = (id: string, selected: string) => {
    if (selected === '즐겨찾기') return starIds.includes(id);
    if (selected === 'My Templates')
      return (
        template &&
        (product
          ? remoteItems.find((item) => item.id === id)?.authorId ===
            product.account.user!.id
          : !!customTemplate(custom, id) ||
            (space === 'demo' && findTemplate(id)?.author === '이승열'))
      );

    if (template && !['All', 'My Templates', '즐겨찾기'].includes(selected))
      return (
        (remoteItems.find((item) => item.id === id)?.category ??
          findIndustryTemplate(id)?.category ??
          '공통 업무') === selected
      );
    return (
      template ||
      selected === '전체' ||
      (remoteItems.find((item) => item.id === id)?.category ??
        blockGroups[blocks.indexOf(id)]) === selected
    );
  };
  const filtered = items.filter(
    (id) =>
      (template
        ? [
            templateSearchText(id),
            customTemplate(custom, id)?.id,
            customTemplate(custom, id)?.name,
            customTemplate(custom, id)?.description,
          ].join(' ')
        : [
            id,
            blockSamples[blocks.indexOf(id)],
            customTemplate(custom, id)?.name,
            customTemplate(custom, id)?.description,
          ].join(' ')
      )
        .toLocaleLowerCase()
        .includes(query) && inTab(id, tab),
  );
  const gallery = useRef<HTMLDivElement>(null);
  const filters = useRef<HTMLDivElement>(null);
  const searchInput = useRef<HTMLInputElement>(null);
  const previousSelection = useRef(chosen);
  const focusSelection = useCallback((id: string) => {
    const card = gallery.current?.querySelector<HTMLElement>(
      '[data-library-id="' + CSS.escape(id) + '"]',
    );
    const filter = filters.current?.querySelector<HTMLElement>(
      '[role="tab"][data-state="active"]',
    );
    (card ?? filter ?? searchInput.current)?.focus({ preventScroll: true });
  }, []);
  // A filter only clears the selection when its card actually leaves the list.
  if (chosen && !filtered.includes(chosen)) select('');
  useLayoutEffect(() => {
    if (
      !chosen &&
      previousSelection.current &&
      document.activeElement === document.body
    )
      focusSelection(previousSelection.current);
    previousSelection.current = chosen;
  }, [chosen, focusSelection]);
  useEffect(() => {
    if (!chosen || draft) return;
    const onEscape = (event: KeyboardEvent) => {
      if (event.key !== 'Escape' || event.defaultPrevented) return;
      if (document.querySelector('[role="dialog"][data-state="open"]')) return;
      select('');
      focusSelection(chosen);
    };
    document.addEventListener('keydown', onEscape);
    return () => document.removeEventListener('keydown', onEscape);
  }, [chosen, draft, focusSelection]);
  const [pageWindow, setPageWindow] = useState({ key: '', count: 15 });
  const pageKey = tab + '/' + query;
  const visibleCount = pageWindow.key === pageKey ? pageWindow.count : 15;
  const sentinel = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const target = sentinel.current;
    if (!target || visibleCount >= filtered.length) return;
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting)
          setPageWindow({
            key: pageKey,
            count: Math.min(visibleCount + 15, filtered.length),
          });
      },
      { rootMargin: '120px' },
    );
    observer.observe(target);
    return () => observer.disconnect();
  }, [pageKey, visibleCount, filtered.length]);
  const toggleStar = (id: string) => {
    if (product) {
      void product.savePreferences((current) => ({
        favorites: current.favorites.some(
          (e) => e.spaceId === space && e.kind === kind && e.id === id,
        )
          ? current.favorites.filter(
              (e) => !(e.spaceId === space && e.kind === kind && e.id === id),
            )
          : [...current.favorites, { spaceId: space, kind, id }],
      }));
      return;
    }
    setStars(
      starIds.includes(id)
        ? starIds.filter((value) => value !== id)
        : [...starIds, id],
    );
  };
  function choose(id: string) {
    setInitialSelection('');
    select(id);
  }
  function closePreview() {
    select('');
    focusSelection(chosen);
  }
  function newTemplate() {
    setDraft({
      id: 'custom:' + crypto.randomUUID(),
      kind: template ? 'template' : 'block',
      name: '',
      description: '',
      body: '',
      sections: undefined,
    });
  }
  function duplicate() {
    const originalName = nameOf(previewId);
    let name = originalName + ' 복사본';
    let n = 2;
    while (custom.some((item) => item.name === name) || findTemplate(name))
      name = originalName + ' 복사본 ' + n++;
    setDraft({
      id: 'custom:' + crypto.randomUUID(),
      kind: template ? 'template' : 'block',
      name,
      description:
        chosenCustom?.description ||
        findTemplate(previewId)?.description ||
        originalName + ' 블록을 활용하는 양식이에요.',
      ...(template
        ? libraryContent(previewId, custom)
        : (customTemplate(custom, previewId) ??
          documentContent(blockContent(previewId)))),
    });
  }
  const tabs = template
    ? [
        'All',
        'My Templates',
        '즐겨찾기',
        '게임 기획',
        '개발·QA',
        '라이브 운영',
        '공통 업무',
        '인사·운영',
      ]
    : [
        '전체',
        '패널',
        '작업·상태',
        '표·레이아웃',
        '텍스트',
        '게임 업무',
        '즐겨찾기',
      ];
  
 const libraryOnUse = () => {
              if (product)
                void product.savePreferences((current) => ({
                  recent: [
                    { spaceId: space, kind, id: previewId },
                    ...current.recent.filter(
                      (e) =>
                        !(
                          e.spaceId === space &&
                          e.kind === kind &&
                          e.id === previewId
                        ),
                    ),
                  ].slice(0, 50),
                }));
              else
                setRecentUsed((current) =>
                  [
                    previewId,
                    ...current.filter((id) => id !== previewId),
                  ].slice(0, 10),
                );
            };
 async function removeSelected() {
   if (deleting || !window.confirm('이 양식을 삭제할까요? 이미 작성한 문서의 본문은 유지됩니다.')) return;
   const item = remoteItems.find(entry => entry.id === previewId);
   if (!item) return;
   setMutationError('');
   try { await deleteMutation.mutateAsync({ space, kind, id: item.id, version: item.version }); closePreview(); }
   catch (error) { setMutationError(error instanceof Error ? error.message : '삭제하지 못했어요.'); }
 }
 return { base, space, kind, initialQuery, mutationError, setMutationError, deleting, removeSelected, template, product, localCustom, saveLocal, remoteItems, custom, saveItem, draft, setDraft, q, setQ, search, setSearch, tab, setTab, chosen, select, initialSelection, setInitialSelection, initialCustom, localStars, setStars, stars, starIds, items, localRecent, setRecentUsed, recentUsed, previewId, chosenCustom, nameOf, query, inTab, filtered, gallery, filters, searchInput, previousSelection, focusSelection, pageWindow, setPageWindow, pageKey, visibleCount, sentinel, toggleStar, choose, closePreview, newTemplate, duplicate, tabs, libraryOnUse };
}
export type LibraryState = ReturnType<typeof useLibraryState>;
