
import { catalogClassNames } from "@/features/catalog/components/catalogStyles";
import { useState } from 'react';
import { canWorkInSpace } from '@/features/company/utils/permissions';
import { api } from '@/lib/api/client';
import { TemplateEditorDialog } from '@/features/catalog/components/TemplateEditorDialog';
import type { CustomTemplate } from '@/features/catalog/utils/customTemplates';
import type { ConnectedState } from '@/features/workspace/model/useConnectedWorkspace';
import { LayoutTemplate, Layers, X } from 'lucide-react';
import { Button } from '@/components/ui';
import { DynamicEditor } from '@/features/editor/components/DynamicEditor';
import { TemplateThumbnail } from '@/features/catalog/components/TemplateThumbnail';
import { documentContent } from '@/features/editor/utils/editorContent';
import type { CatalogItem, Content } from '@/lib/api/client';
export function ConnectedCatalog({
  state,
  catalogTab,
  setCatalogTab,
  templates,
  blocks,
  preview,
  setPreview,
  busy,
  isAdmin,
  canEdit,
  createDocument,
  insertBlock,
}: {
  state: ConnectedState;
  catalogTab: 'templates' | 'blocks';
  setCatalogTab: (value: 'templates' | 'blocks') => void;
  templates: CatalogItem[];
  blocks: CatalogItem[];
  preview: CatalogItem | null;
  setPreview: (value: CatalogItem | null) => void;
  busy: boolean;
  isAdmin: boolean;
  canEdit: boolean;
  createDocument: (id?: string) => Promise<void>;
  insertBlock: (blocks: Content['blocks']) => void;
}) {
  const [editing, setEditing] = useState<CustomTemplate | null>(null);
  const [editingItem, setEditingItem] = useState<CatalogItem | null>(null);
  const [query, setQuery] = useState('');
  const catalog = catalogTab === 'templates' ? templates : blocks;
  const writable =
    preview &&
    !preview.readOnly &&
    (preview.authorId === state.account?.user?.id || isAdmin);
  const edit = (item: CatalogItem | null) => {
    setEditingItem(item);
    setEditing({
      id: item?.id || crypto.randomUUID(),
      kind: catalogTab === 'blocks' ? 'block' : 'template',
      name: item?.name || '',
      description: item?.description || '',
      ...(item
        ? documentContent(item.content.blocks)
        : { body: '', sections: [] }),
    });
  };
  return (
    <section className={catalogClassNames("space-y-4")}>
      <div className={catalogClassNames("flex flex-wrap items-center gap-2")}>
        <Button
          variant={catalogTab === 'templates' ? 'secondary' : 'ghost'}
          onClick={() => {
            setCatalogTab('templates');
            setPreview(null);
          }}
        >
          <LayoutTemplate size={16} />
          템플릿
        </Button>
        <Button
          variant={catalogTab === 'blocks' ? 'secondary' : 'ghost'}
          onClick={() => {
            setCatalogTab('blocks');
            setPreview(null);
          }}
        >
          <Layers size={16} />
          블록
        </Button>
      </div>
      <div className={catalogClassNames("flex flex-wrap gap-3")}>
        <input
          type="search"
          className={catalogClassNames("min-w-0 flex-1 rounded-lg border px-3 py-2 text-sm")}
          aria-label="서버 양식 검색"
          placeholder="양식 이름·설명 검색"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
        />
        <Button disabled={busy} onClick={() => edit(null)}>
          새 {catalogTab === 'templates' ? '템플릿' : '블록'}
        </Button>
      </div>
      <div className={catalogClassNames("grid items-start gap-4 lg:grid-cols-[minmax(0,1fr)_360px]")}>
        <div className={catalogClassNames("grid grid-cols-2 gap-3 xl:grid-cols-3")}>
          {catalog
            .filter((item) =>
              [item.name, item.description].join(' ').includes(query.trim()),
            )
            .map((item) => (
              <button
                key={item.id}
                className={catalogClassNames("min-w-0 overflow-hidden rounded-xl border bg-white text-left hover:border-primary")}
                onClick={() => setPreview(item)}
              >
                <div className={catalogClassNames("h-32 overflow-hidden bg-muted p-3")} aria-hidden>
                  <TemplateThumbnail
                    name={item.name}
                    tone="#7a1f2e"
                    content={documentContent(item.content.blocks)}
                  />
                </div>
                <strong className={catalogClassNames("block p-3 text-sm")}>{item.name}</strong>
              </button>
            ))}
        </div>
        {preview && (
          <aside className={catalogClassNames("libraryPreview min-w-0 rounded-xl border bg-white p-4")}>
            <div className={catalogClassNames("flex items-center justify-between gap-2")}>
              <h2 className={catalogClassNames("font-bold")}>{preview.name}</h2>
              <Button
                size="icon"
                variant="ghost"
                aria-label="미리보기 닫기"
                onClick={() => setPreview(null)}
              >
                <X />
              </Button>
            </div>
            {writable && (
              <div className={catalogClassNames("mt-3 flex gap-2")}>
                <Button
                  size="sm"
                  variant="outline"
                  disabled={busy}
                  onClick={() => edit(preview)}
                >
                  편집
                </Button>
                <Button
                  size="sm"
                  variant="ghost"
                  disabled={busy}
                  onClick={() => {
                    if (
                      !window.confirm(
                        '이 양식을 삭제할까요? 이미 만든 문서는 유지됩니다.',
                      )
                    )
                      return;
                    void state.run(async () => {
                      await api(
                        'document',
                        `/spaces/${state.space!.id}/${catalogTab}/${preview.id}`,
                        {
                          method: 'DELETE',
                          csrf: state.csrf,
                          body: { version: preview.version },
                        },
                      );
                      setPreview(null);
                      await state.loadSpace(state.space!);
                      state.setNotice('양식을 삭제했어요.');
                    });
                  }}
                >
                  삭제
                </Button>
              </div>
            )}
            <p className={catalogClassNames("my-3 text-sm text-muted-foreground")}>
              {preview.description}
            </p>
            <div className={catalogClassNames("max-h-[60vh] overflow-auto")}>
              <DynamicEditor
                key={preview.id}
                {...documentContent(preview.content.blocks)}
              />
            </div>
            {catalogTab === 'templates' ? (
              <Button
                className={catalogClassNames("mt-4")}
                disabled={busy || !canWorkInSpace(state.space)}
                onClick={() => createDocument(preview.id)}
              >
                이 양식으로 시작
              </Button>
            ) : (
              <Button
                className={catalogClassNames("mt-4")}
                disabled={busy || !canEdit}
                onClick={() => insertBlock(preview.content.blocks)}
              >
                커서 위치에 추가
              </Button>
            )}
          </aside>
        )}
      </div>
      {editing && (
        <TemplateEditorDialog
          key={editing.id}
          initial={editing}
          onClose={() => setEditing(null)}
          nameTaken={(name) =>
            catalog.some((item) => item.id !== editing.id && item.name === name)
          }
          onSave={async (draft) => {
            if (!state.space) return false;
            const content = {
              schemaVersion: 1,
              blocks: draft.sections?.flatMap((s) => s.blocks) ?? [],
            };
            const saved = await api<CatalogItem>(
              'document',
              `/spaces/${state.space.id}/${catalogTab}` +
                (editingItem ? '/' + editingItem.id : ''),
              {
                method: editingItem ? 'PATCH' : 'POST',
                csrf: state.csrf,
                body: {
                  name: draft.name,
                  description: draft.description,
                  category: editingItem?.category || '사용자 양식',
                  content,
                  ...(editingItem ? { version: editingItem.version } : {}),
                },
              },
            );
            setPreview(saved);
            try {
              await state.loadSpace(state.space);
            } catch {
              state.setError(
                '양식은 저장됐지만 목록 갱신에 실패했어요. 새로고침해 주세요.',
              );
            }
            state.setNotice('양식을 서버에 저장했어요.');
            return true;
          }}
        />
      )}
    </section>
  );
}
