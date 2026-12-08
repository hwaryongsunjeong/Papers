'use client';
import { catalogClassNames } from '@/features/catalog/components/catalogStyles';

import {
  canManageCompany,
  canWorkInSpace,
} from '@/features/company/utils/permissions';

import { FileText, Blocks } from 'lucide-react';

import { Workspace } from '@/features/workspace/components/UI';
import { findTemplate } from '@/features/catalog/utils/templateCatalog';
import {
  blockGroups,
  blocks,
} from '@/features/workspace/__fixtures__/fixtures';

import {
  customTemplate,
  libraryContent,
} from '@/features/catalog/utils/customTemplates';

import { LibraryPreview } from '@/features/catalog/components/LibraryPreview';
import {
  blockContent,
  documentContent,
} from '@/features/editor/utils/editorContent';
import { useLibraryState } from '../hooks/useLibraryState';
import { LibraryCollection } from './LibraryCollection';
export function Library(
  props: Parameters<typeof useLibraryState>[0] & {
    onCreateDocument?: (
      name: string,
      content: import('@/features/catalog/utils/customTemplates').TemplateContent,
      templateId?: string,
    ) => void;
  },
) {
  const model = useLibraryState(props);
  const {
    base,
    space,
    mutationError,
    removeSelected,
    template,
    product,
    remoteItems,
    custom,
    setDraft,
    setQ,
    setSearch,
    setTab,
    chosen,
    select,
    starIds,
    items,
    recentUsed,
    previewId,
    chosenCustom,
    nameOf,
    toggleStar,
    closePreview,
    duplicate,
    libraryOnUse,
  } = model;
  return (
    <Workspace title={template ? '템플릿' : '블록'} space={space}>
      {mutationError && <p role="alert">{mutationError}</p>}
      <div
        data-catalog-scope={space}
        className={catalogClassNames('libraryCanvas')}
      >
        <LibraryCollection {...model} />
        {!chosen ? (
          <aside
            style={{ background: '#f8f9fb', borderRadius: 12 }}
            className={catalogClassNames('libraryPreview libraryIntro')}
          >
            <span className={catalogClassNames('libraryIntroIcon')}>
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
            onUse={libraryOnUse}
            onCreate={
              props.onCreateDocument
                ? () =>
                    props.onCreateDocument?.(
                      nameOf(previewId),
                      template
                        ? libraryContent(previewId, custom)
                        : (customTemplate(custom, previewId) ??
                            documentContent(blockContent(previewId))),
                      template ? previewId : undefined,
                    )
                : undefined
            }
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
                ? removeSelected
                : undefined
            }
            onDuplicate={duplicate}
          />
        )}
      </div>
    </Workspace>
  );
}
