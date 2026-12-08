'use client';
import { EditorSidebarContent } from '@/features/editor/components/EditorLayout';

import {
  EditorTemplatePreview,
  EditorHoverPreview,
  EditorPreviewSheet,
} from '@/features/editor/components/EditorLibrary';

import { createPortal } from 'react-dom';
import { blockContent } from '@/features/editor/utils/editorContent';

import { Tabs } from '@/features/workspace/components/UI';

import { TemplateThumbnail } from '@/features/catalog/components/TemplateThumbnail';
import { libraryContent } from '@/features/catalog/utils/customTemplates';

import { useEditorSidebarState } from '../hooks/useEditorSidebarState';
import { EditorDocumentProperties } from './EditorDocumentProperties';
import { EditorLibraryBrowser } from './EditorLibraryBrowser';
import { EditorPeopleDialog } from './EditorPeopleDialog';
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
        items={[props.overviewLabel ?? '문서 정보', '템플릿', '블록']}
        value={tab}
        onChange={(value) => {
          setTab(value);
          setQuery('');
          setPreview('');
        }}
      >
        <EditorSidebarContent>
          <div className="writeSidebarContent" data-tab={tab}>
            {tab === (props.overviewLabel ?? '문서 정보') ? (
              <EditorDocumentProperties {...model} />
            ) : (
              <EditorLibraryBrowser {...model} />
            )}
          </div>
        </EditorSidebarContent>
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
      <EditorPeopleDialog {...model} />
    </>
  );
}
