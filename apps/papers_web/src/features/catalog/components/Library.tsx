'use client';
import { WorkspaceLibraryHead, WorkspacePanel, WorkspacePrimary, WorkspaceButton, WorkspaceToolbar } from '@/features/workspace/components/WorkspacePrimitives';
import { WorkspaceTemplateBanner } from '@/features/workspace/components/WorkspacePrimitives2';
import { WorkspaceGallery, WorkspaceTemplates, WorkspaceBlocks, WorkspaceNewTemplate } from '@/features/workspace/components/WorkspaceGallery';

import {
  canManageCompany,
  canWorkInSpace,
} from '@/features/company/utils/permissions';

import { useProduct } from '@/features/workspace/model/ProductProvider';
import { api, type CatalogItem } from '@/lib/api/client';
import { findIndustryTemplate } from '@/features/catalog/model/industryTemplates';
import { Button } from '@/components/ui';
import { useStored } from '@/features/workspace/model/useStored';
import { GalleryCard } from '@/features/catalog/components/GalleryCard';
import { ArrowRight, Plus, Search, FileText, Blocks } from 'lucide-react';
import Link from 'next/link';
import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
} from 'react';
import { Tabs, Workspace } from '@/features/workspace/components/UI';
import {
  findTemplate,
  templateId,
  templateSearchText,
} from '@/features/catalog/model/templateCatalog';
import {
  blockGroups,
  blockSamples,
  blocks,
  templateCatalog,
} from '@/features/workspace/model/fixtures';
import { useCustomTemplates } from '@/features/catalog/model/useCustomTemplates';
import {
  customTemplate,
  libraryContent,
  type CustomTemplate,
} from '@/features/catalog/model/customTemplates';
import { TemplateEditorDialog } from '@/features/catalog/components/TemplateEditorDialog';
import { LibraryPreview } from '@/features/catalog/components/LibraryPreview';
import {
  blockContent,
  documentContent,
} from '@/features/editor/model/editorContent';

export function Library({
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
  const [deleting, setDeleting] = useState(false);
  const template = kind === 'templates';
  const product = useProduct();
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
    const saved = await api<CatalogItem>(
      'document',
      `/spaces/${space}/${kind}` + (existing ? '/' + item.id : ''),
      {
        method: existing ? 'PATCH' : 'POST',
        csrf: product.account.csrfToken,
        body: {
          name: item.name,
          description: item.description,
          category: existing?.category ?? '공통 업무',
          content: {
            schemaVersion: 1,
            blocks: item.sections?.flatMap((section) => section.blocks) ?? [],
          },
          ...(existing
            ? { version: item.serverVersion ?? existing.version }
            : {}),
        },
      },
    );
    await product.refresh();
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
  return (
    <Workspace title={template ? '템플릿' : '블록'} space={space}>
      {mutationError && <p role="alert">{mutationError}</p>}
      <div className="libraryCanvas">
        <div className="libraryCollection">
          <WorkspaceLibraryHead><div className="libraryHead">
            <p>
              {template
                ? '양식을 고르면 오른쪽에서 미리 볼 수 있어요'
                : '블록을 고르면 오른쪽에서 미리 볼 수 있어요'}
            </p>
            <div>
              <label className="librarySearch">
                <Search size={16} aria-hidden />
                <input
                  ref={searchInput}
                  className="border-0 bg-transparent"
                  aria-label="검색"
                  placeholder={template ? '템플릿 이름 검색' : '블록 이름 검색'}
                  value={search}
                  onChange={(e) => {
                    setInitialSelection('');
                    setSearch(e.target.value);
                  }}
                />
              </label>
              {(template || product) && (
                <Button variant="outline" onClick={newTemplate}>
                  <Plus size={16} />
                  {template ? '새 템플릿' : '새 블록'}
                </Button>
              )}
            </div>
          </div></WorkspaceLibraryHead>
          {draft && (
            <TemplateEditorDialog
              key={draft.id}
              initial={draft}
              onClose={() => setDraft(null)}
              nameTaken={(name) =>
                !!findTemplate(name) ||
                custom.some(
                  (item) => item.id !== draft.id && item.name === name,
                )
              }
              onSave={async (item) => {
                if (!(await saveItem(item))) return false;
                setSearch('');
                setQ('');
                setTab(template ? 'All' : '전체');
                if (!product) select(item.id);
                return true;
              }}
            />
          )}
          {template && (
            <WorkspacePanel><WorkspaceTemplateBanner><Link
              className="panel templateBanner libraryBanner"
              href={base + '/omok'}
            >
              <h2>오목이에게 어떤 글이 필요한지 말해 보세요</h2>
              <WorkspacePrimary><WorkspaceButton><span className="primary button">
                요청하기 <ArrowRight size={16} />
              </span></WorkspaceButton></WorkspacePrimary>
            </Link></WorkspaceTemplateBanner></WorkspacePanel>
          )}
          <WorkspaceToolbar><div ref={filters} className="toolbar libraryFilters">
            <Tabs
              items={tabs}
              value={tab}
              onChange={(value) => {
                setInitialSelection('');
                setTab(value);
              }}
              label={(value) => (
                <>
                  {value === '즐겨찾기' ? '즐겨찾기' : value}{' '}
                  <span className="libraryFilterCount">
                    {items.filter((id) => inTab(id, value)).length}
                  </span>
                </>
              )}
            />
          </div></WorkspaceToolbar>
          <div className="libraryLayout">
            <WorkspaceGallery><WorkspaceTemplates><WorkspaceBlocks><div
              ref={gallery}
              className={template ? 'gallery templates' : 'gallery blocks'}
            >
              {filtered.slice(0, visibleCount).map((id) => (
                <GalleryCard
                  id={id}
                  content={
                    template
                      ? libraryContent(id, custom)
                      : (customTemplate(custom, id) ??
                        documentContent(blockContent(id)))
                  }
                  name={nameOf(id)}
                  metadata={
                    product
                      ? {
                          category:
                            remoteItems.find((item) => item.id === id)
                              ?.category ?? '양식',
                          author: remoteItems.find((item) => item.id === id)
                            ?.readOnly
                            ? 'Papers'
                            : (product.members.find(
                                (m) =>
                                  m.id ===
                                  remoteItems.find((item) => item.id === id)
                                    ?.authorId,
                              )?.name ?? '회사 양식'),
                        }
                      : undefined
                  }
                  template={template}
                  index={items.indexOf(id)}
                  key={id}
                  choose={() => choose(id)}
                  selected={chosen === id}
                  starred={starIds.includes(id)}
                  toggleStar={() => toggleStar(id)}
                />
              ))}
              {template &&
                !q &&
                tab === 'All' &&
                visibleCount >= filtered.length && (
                  <WorkspaceNewTemplate><Button
                    variant="outline"
                    className="newTemplate h-full border-dashed shadow-none"
                    onClick={newTemplate}
                  >
                    <span className="newTemplateIcon">
                      <Plus size={20} />
                    </span>
                    <span>새 템플릿 만들기</span>
                  </Button></WorkspaceNewTemplate>
                )}
              {!filtered.length && (
                <div className="libraryEmpty">
                  <p>
                    {template ? '맞는 템플릿이 없어요' : '맞는 블록이 없어요'}
                  </p>
                  {template ? (
                    <Link href={base + '/omok'}>
                      오목이에게 필요한 양식을 요청해 보세요{' '}
                      <ArrowRight size={16} />
                    </Link>
                  ) : (
                    <Button
                      variant="outline"
                      onClick={() => {
                        setSearch('');
                        setQ('');
                        setTab('전체');
                      }}
                    >
                      전체 블록 보기
                    </Button>
                  )}
                </div>
              )}
            </div></WorkspaceBlocks></WorkspaceTemplates></WorkspaceGallery>
          </div>
          {visibleCount < filtered.length && (
            <div ref={sentinel} className="libraryLoadMore">
              <Button
                variant="ghost"
                onClick={() =>
                  setPageWindow({ key: pageKey, count: visibleCount + 15 })
                }
              >
                더 보기 ({Math.min(visibleCount, filtered.length)} /{' '}
                {filtered.length})
              </Button>
            </div>
          )}
        </div>
        {!chosen ? (
          <aside className="libraryPreview libraryIntro">
            <span className="libraryIntroIcon">
              {template ? <FileText size={26} /> : <Blocks size={26} />}
            </span>
            <h2>
              {template ? '어떤 문서를 만들까요?' : '필요한 블록을 골라보세요'}
            </h2>
            <p>
              왼쪽에서 양식을 선택하면 여기에서 실제 구성을 살펴볼 수 있어요.
            </p>
            <ol>
              <li>업무에 맞는 양식 찾기</li>
              <li>본문 미리보기로 구성 확인하기</li>
              <li>사용하거나 복제해서 내 양식 만들기</li>
            </ol>
            {recentUsed.some((id) => items.includes(id)) && (
              <section>
                <h3>최근 사용한 양식</h3>
                {recentUsed
                  .filter((id) => items.includes(id))
                  .slice(0, 5)
                  .map((id) => (
                    <button
                      key={id}
                      onClick={() => {
                        setSearch('');
                        setQ('');
                        setTab(template ? 'All' : '전체');
                        select(id);
                      }}
                    >
                      {nameOf(id)} <span>→</span>
                    </button>
                  ))}
              </section>
            )}
          </aside>
        ) : (
          <LibraryPreview
            onUse={() => {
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
            }}
            name={nameOf(previewId)}
            label={
              template
                ? (findTemplate(previewId)?.label ?? '내 템플릿')
                : (blockGroups[blocks.indexOf(previewId)] ?? '블록')
            }
            color={template ? findTemplate(previewId)?.color : undefined}
            background={
              template ? findTemplate(previewId)?.background : undefined
            }
            description={
              chosenCustom?.description ||
              (template
                ? (findTemplate(previewId)?.description ??
                  '반복해서 사용할 문서 양식이에요.')
                : `${nameOf(previewId)} 블록을 문서에 추가하고 내용에 맞게 편집하세요.`)
            }
            content={
              template
                ? libraryContent(previewId, custom)
                : (customTemplate(custom, previewId) ??
                  documentContent(blockContent(previewId)))
            }
            template={template}
            disabledReason={
              product && !canWorkInSpace(product.space)
                ? '관리자는 양식을 관리할 수 있어요. 문서 작성은 팀원 계정을 사용해 주세요.'
                : template && findTemplate(previewId)?.usable === false
                  ? '매주 금요일에 자동으로 만들어져요'
                  : undefined
            }
            starred={starIds.includes(previewId)}
            toggleStar={() => toggleStar(previewId)}
            onClose={closePreview}
            recommended={!chosen}
            href={
              base +
              '/docs/new/edit?' +
              (template ? 'template' : 'block') +
              '=' +
              encodeURIComponent(previewId)
            }
            onEdit={
              chosenCustom &&
              (!product ||
                remoteItems.some(
                  (item) =>
                    item.id === previewId &&
                    !item.readOnly &&
                    (item.authorId === product.account.user!.id ||
                      canManageCompany(product.space)),
                ))
                ? () => setDraft(chosenCustom)
                : undefined
            }
            onDelete={
              product &&
              remoteItems.some(
                (item) =>
                  item.id === previewId &&
                  !item.readOnly &&
                  (item.authorId === product.account.user!.id ||
                    canManageCompany(product.space)),
              )
                ? async () => {
                    if (
                      deleting ||
                      !window.confirm(
                        '이 양식을 삭제할까요? 이미 작성한 문서의 본문은 유지됩니다.',
                      )
                    )
                      return;
                    setDeleting(true);
                    setMutationError('');
                    try {
                      const item = remoteItems.find(
                        (entry) => entry.id === previewId,
                      )!;
                      await api(
                        'document',
                        `/spaces/${space}/${kind}/${item.id}`,
                        {
                          method: 'DELETE',
                          csrf: product.account.csrfToken,
                          body: { version: item.version },
                        },
                      );
                      closePreview();
                      await product.refresh();
                    } catch (e) {
                      setMutationError(
                        e instanceof Error ? e.message : '삭제하지 못했어요.',
                      );
                    } finally {
                      setDeleting(false);
                    }
                  }
                : undefined
            }
            onDuplicate={duplicate}
          />
        )}
      </div>
    </Workspace>
  );
}
