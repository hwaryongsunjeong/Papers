import { marketingClassNames } from '@/features/marketing/components/marketingStyles';

import { catalogClassNames } from '@/features/catalog/components/catalogStyles';

import { managementClassNames } from '@/components/common/ManagementStyles';

import {
  EditorItemSearch,
  EditorTemplateGroups,
  EditorTemplateLabel,
  EditorTemplateRow,
  EditorTemplateIcon,
  EditorApplied,
  EditorPanelHint,
  EditorBlockChoices,
  EditorTemplatePreview,
  EditorHoverPreview,
  EditorPreviewSheet,
} from '@/features/editor/components/EditorLibrary';
import { EditorReplaceCopy } from '@/features/editor/components/EditorLayout';
import { WorkspaceActions } from '@/features/workspace/components/WorkspacePrimitives';
import { useState, type SyntheticEvent } from 'react';
import { createPortal } from 'react-dom';
import { File, FileText, Search } from 'lucide-react';
import { Button } from '@/components/ui';
import { TemplateThumbnail } from '@/features/catalog/components/TemplateThumbnail';
import { documentContent } from '@/features/editor/utils/editorContent';
import { WorkspaceDialog } from '@/features/workspace/components/WorkspaceDialog';
import type { CatalogItem } from '@/lib/api/client';

const tone = '#7a1f2e';

/** Server templates and blocks in the editor sidebar's list design. */
export function ServerLibraryPanel({
  kind,
  items,
  appliedId,
  disabled,
  onApply,
  onInsert,
}: {
  kind: '템플릿' | '블록';
  items: CatalogItem[];
  appliedId?: string | null;
  disabled: boolean;
  onApply: (item: CatalogItem) => void;
  onInsert: (item: CatalogItem) => void;
}) {
  const [query, setQuery] = useState('');
  const [preview, setPreview] = useState<{
    item: CatalogItem;
    left: number;
    top: number;
  } | null>(null);
  const [candidate, setCandidate] = useState<CatalogItem | null>(null);
  const filtered = items.filter((item) =>
    [item.name, item.description, item.category]
      .join(' ')
      .toLocaleLowerCase()
      .includes(query.trim().toLocaleLowerCase()),
  );
  const groups = [...new Set(filtered.map((item) => item.category))];
  const show = (item: CatalogItem, event: SyntheticEvent<HTMLElement>) => {
    const rect = event.currentTarget.getBoundingClientRect();
    setPreview({
      item,
      left: Math.max(8, rect.left - 324),
      top: Math.max(8, Math.min(rect.top, window.innerHeight - 340)),
    });
  };
  const hover = (item: CatalogItem) => ({
    onMouseEnter: (e: SyntheticEvent<HTMLElement>) => show(item, e),
    onFocus: (e: SyntheticEvent<HTMLElement>) => show(item, e),
    onMouseLeave: () => setPreview(null),
    onBlur: () => setPreview(null),
  });
  return (
    <>
      <EditorItemSearch>
        <label className={'writeItemSearch'}>
          <Search size={15} />
          <input
            value={query}
            onChange={(e) => {
              setQuery(e.target.value);
              setPreview(null);
            }}
            aria-label={kind + ' 검색'}
            placeholder={kind + ' 검색'}
          />
        </label>
      </EditorItemSearch>
      {kind === '템플릿' ? (
        <EditorTemplateGroups>
          <div
            className={'writeTemplateGroups'}
            onScroll={() => setPreview(null)}
          >
            {groups.map((group) => {
              const entries = filtered.filter(
                (item) => item.category === group,
              );
              return (
                <section key={group}>
                  <h3>
                    <EditorTemplateLabel>
                      <span className={'writeTemplateLabel'}>{group}</span>
                    </EditorTemplateLabel>
                    <small>{entries.length}</small>
                  </h3>
                  {entries.map((item) => (
                    <EditorTemplateRow key={item.id}>
                      <button
                        type="button"
                        key={item.id}
                        className={'writeTemplateRow'}
                        disabled={disabled}
                        {...hover(item)}
                        onClick={() => {
                          setPreview(null);
                          setCandidate(item);
                        }}
                      >
                        <EditorTemplateIcon>
                          <span className={'writeTemplateIcon'}>
                            <File size={17} />
                          </span>
                        </EditorTemplateIcon>
                        <span>
                          <strong>{item.name}</strong>
                          <small>{item.description}</small>
                        </span>
                        {appliedId === item.id && (
                          <EditorApplied>
                            <span className={'writeApplied'}>적용됨</span>
                          </EditorApplied>
                        )}
                      </button>
                    </EditorTemplateRow>
                  ))}
                </section>
              );
            })}
            {!filtered.length && (
              <EditorPanelHint>
                <p className={'writePanelHint'}>맞는 템플릿이 없어요</p>
              </EditorPanelHint>
            )}
          </div>
        </EditorTemplateGroups>
      ) : (
        <>
          <EditorPanelHint>
            <p className={'writePanelHint'}>
              누르면 커서가 있는 곳에 블록이 들어가요.
            </p>
          </EditorPanelHint>
          <EditorBlockChoices>
            <div
              className={'writeBlockChoices'}
              onScroll={() => setPreview(null)}
            >
              {filtered.map((item) => (
                <button
                  type="button"
                  key={item.id}
                  disabled={disabled}
                  {...hover(item)}
                  onMouseDown={(e) => e.preventDefault()}
                  onClick={() => onInsert(item)}
                >
                  <FileText size={15} />
                  {item.name}
                </button>
              ))}
            </div>
          </EditorBlockChoices>
          {!filtered.length && (
            <EditorPanelHint>
              <p className={'writePanelHint'}>맞는 블록이 없어요</p>
            </EditorPanelHint>
          )}
        </>
      )}
      {preview &&
        createPortal(
          <EditorTemplatePreview>
            <EditorHoverPreview>
              <aside
                className={'writeTemplatePreview writeHoverPreview'}
                style={{ left: preview.left, top: preview.top }}
                aria-label={preview.item.name + ' 미리보기'}
              >
                <small>미리보기</small>
                <EditorPreviewSheet>
                  <div className={'writePreviewSheet'}>
                    <TemplateThumbnail
                      id={preview.item.id}
                      liveFallback
                      name={preview.item.name}
                      tone={tone}
                      content={documentContent(preview.item.content.blocks)}
                    />
                  </div>
                </EditorPreviewSheet>
              </aside>
            </EditorHoverPreview>
          </EditorTemplatePreview>,
          document.body,
        )}
      <WorkspaceDialog
        className={'sm:max-w-[460px]'}
        title="이 템플릿을 선택하시겠습니까?"
        open={!!candidate}
        onOpenChange={() => setCandidate(null)}
      >
        <EditorReplaceCopy>
          <div className={'writeReplaceCopy'}>
            <EditorTemplateLabel>
              <span className={'writeTemplateLabel'}>{candidate?.name}</span>
            </EditorTemplateLabel>
            <p>
              지금 본문이 선택한 템플릿으로 대체돼요. 저장하기 전에는 서버
              원문이 바뀌지 않아요.
            </p>
          </div>
        </EditorReplaceCopy>
        <WorkspaceActions>
          <div
            className={marketingClassNames(
              catalogClassNames(managementClassNames('actions')),
            )}
          >
            <Button variant="outline" onClick={() => setCandidate(null)}>
              취소
            </Button>
            <Button
              onClick={() => {
                if (candidate) onApply(candidate);
                setCandidate(null);
              }}
            >
              확인
            </Button>
          </div>
        </WorkspaceActions>
      </WorkspaceDialog>
    </>
  );
}
