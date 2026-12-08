'use client';

import { catalogClassNames } from '@/features/catalog/components/catalogStyles';

import { LibraryAssistantBanner } from './LibraryAssistantBanner';
import { WorkspaceNewTemplate } from '@/features/workspace/components/WorkspaceGallery';

import { Button } from '@/components/ui';

import { GalleryCard } from '@/features/catalog/components/GalleryCard';
import { ArrowRight, Plus, Search } from 'lucide-react';
import Link from 'next/link';

import { Tabs } from '@/features/workspace/components/UI';
import { findTemplate } from '@/features/catalog/utils/templateCatalog';

import {
  customTemplate,
  libraryContent,
} from '@/features/catalog/utils/customTemplates';
import { TemplateEditorDialog } from '@/features/catalog/components/TemplateEditorDialog';

import {
  blockContent,
  documentContent,
} from '@/features/editor/utils/editorContent';
import type { LibraryState } from '../hooks/useLibraryState';
export function LibraryCollection(model: LibraryState) {
  const {
    base,
    template,
    product,
    remoteItems,
    custom,
    saveItem,
    draft,
    setDraft,
    q,
    setQ,
    search,
    setSearch,
    tab,
    setTab,
    chosen,
    select,
    setInitialSelection,
    starIds,
    items,
    nameOf,
    inTab,
    filtered,
    gallery,
    filters,
    searchInput,
    setPageWindow,
    pageKey,
    visibleCount,
    sentinel,
    toggleStar,
    choose,
    newTemplate,
    tabs,
  } = model;
  return (
    <div className={catalogClassNames('libraryCollection')}>
      <div className={catalogClassNames('libraryHead')}>
        <p>
          {template
            ? '양식을 고르면 오른쪽에서 미리 볼 수 있어요'
            : '블록을 고르면 오른쪽에서 미리 볼 수 있어요'}
        </p>
        <div>
          <label className={catalogClassNames('librarySearch')}>
            <Search size={16} aria-hidden />
            <input
              ref={searchInput}
              className={'border-0 bg-transparent'}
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
      </div>

      {draft && (
        <TemplateEditorDialog
          key={draft.id}
          initial={draft}
          onClose={() => setDraft(null)}
          nameTaken={(name) =>
            !!findTemplate(name) ||
            custom.some((item) => item.id !== draft.id && item.name === name)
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
      <LibraryAssistantBanner space={base} />

      <div ref={filters} className={catalogClassNames('libraryFilters')}>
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
              <span className={'libraryFilterCount'}>
                {items.filter((id) => inTab(id, value)).length}
              </span>
            </>
          )}
        />
      </div>

      <div className={catalogClassNames('libraryLayout')}>
        <div
          ref={gallery}
          style={{
            gridTemplateColumns:
              'repeat(var(--library-columns), minmax(0, 1fr))',
          }}
          className={catalogClassNames(
            'grid gap-3 [--library-columns:2] min-[1000px]:[--library-columns:3] min-[1500px]:[--library-columns:5]',
          )}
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
                        remoteItems.find((item) => item.id === id)?.category ??
                        '양식',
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
              <WorkspaceNewTemplate>
                <Button
                  variant="outline"
                  className={catalogClassNames(
                    'newTemplate h-full border-dashed shadow-none',
                  )}
                  onClick={newTemplate}
                >
                  <span className={catalogClassNames('newTemplateIcon')}>
                    <Plus size={20} />
                  </span>
                  <span>새 템플릿 만들기</span>
                </Button>
              </WorkspaceNewTemplate>
            )}
          {!filtered.length && (
            <div className={catalogClassNames('libraryEmpty')}>
              <p>{template ? '맞는 템플릿이 없어요' : '맞는 블록이 없어요'}</p>
              {template ? (
                <Link
                  href={
                    base.startsWith('/departments/')
                      ? base + '/templates'
                      : base + '/omok'
                  }
                >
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
        </div>
      </div>
      {visibleCount < filtered.length && (
        <div ref={sentinel} className={catalogClassNames('libraryLoadMore')}>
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
  );
}
