'use client';
import { EditorSidebarContent } from '@/features/editor/components/EditorLayout';

import {
  EditorTemplatePreview,
  EditorHoverPreview,
  EditorPreviewSheet,
} from '@/features/editor/components/EditorLibrary';

import { createPortal } from 'react-dom';
import { blockContent } from '@/features/editor/utils/editorContent';

import { Tabs, TabsList, TabsTrigger, TabsContent } from '@/components/ui';

import { TemplateThumbnail } from '@/features/catalog/components/TemplateThumbnail';
import { libraryContent } from '@/features/catalog/utils/customTemplates';

import { useEditorSidebarState } from '../hooks/useEditorSidebarState';
import { EditorDocumentProperties } from './EditorDocumentProperties';
import { EditorLibraryBrowser } from './EditorLibraryBrowser';
export function EditorSidebar(
  props: Parameters<typeof useEditorSidebarState>[0] & {
    overviewLabel?: string;
  },
) {
  const model = useEditorSidebarState(props);
  const {
    custom,
    tab,
    setTab,
    setQuery,
    preview,
    setPreview,
    anchor,
    selectedPreview,
  } = model;
  return (
    <>
      <Tabs
        value={tab}
        onValueChange={(value) => {
          setTab(value);
          setQuery('');
          setPreview('');
        }}
        className="flex h-full min-h-0 flex-col gap-0"
      >
        <div className="shrink-0 border-b border-border px-5 py-4">
          <TabsList
            style={{ height: 48, padding: 4 }}
            className="grid w-full grid-cols-3 gap-1 rounded-xl bg-muted"
          >
            {[props.overviewLabel ?? '문서 정보', '템플릿', '블록'].map(
              (value) => (
                <TabsTrigger
                  key={value}
                  value={value}
                  style={{
                    height: 40,
                    minHeight: 0,
                    padding: '0 8px',
                    background: tab === value ? '#ffffff' : 'transparent',
                    color:
                      tab === value
                        ? 'var(--primary)'
                        : 'var(--muted-foreground)',
                  }}
                  className="rounded-lg border-0 text-[12px] text-muted-foreground shadow-none after:hidden data-[state=active]:bg-background data-[state=active]:text-primary data-[state=active]:shadow-sm"
                >
                  {value}
                </TabsTrigger>
              ),
            )}
          </TabsList>
        </div>
        {[props.overviewLabel ?? '문서 정보', '템플릿', '블록'].map((value) => (
          <TabsContent
            key={value}
            value={value}
            className="m-0 min-h-0 flex-1 overflow-hidden"
          >
            <EditorSidebarContent>
              <div className="writeSidebarContent" data-tab={value}>
                {value === (props.overviewLabel ?? '문서 정보') ? (
                  <EditorDocumentProperties {...model} />
                ) : (
                  <EditorLibraryBrowser {...model} />
                )}
              </div>
            </EditorSidebarContent>
          </TabsContent>
        ))}
      </Tabs>
      {preview &&
        (selectedPreview || tab === '블록') &&
        createPortal(
          <EditorTemplatePreview>
            <EditorHoverPreview>
              <aside
                className="writeTemplatePreview writeHoverPreview"
                style={{ left: anchor.left, top: anchor.top }}
                aria-label={preview + ' 미리보기'}
              >
                <small>미리보기</small>
                <EditorPreviewSheet>
                  <div className="writePreviewSheet">
                    <TemplateThumbnail
                      id={preview}
                      liveFallback
                      name={selectedPreview?.name ?? preview}
                      tone={selectedPreview?.color ?? '#7c2032'}
                      content={
                        tab === '블록'
                          ? {
                              body: '',
                              sections: [
                                { heading: '', blocks: blockContent(preview) },
                              ],
                            }
                          : libraryContent(selectedPreview!.id, custom)
                      }
                    />
                  </div>
                </EditorPreviewSheet>
              </aside>
            </EditorHoverPreview>
          </EditorTemplatePreview>,
          document.body,
        )}
    </>
  );
}
