'use client';
import { WorkspacePapersEditor } from '@/features/workspace/components/WorkspacePrimitives2';

import {
  getDefaultReactSlashMenuItems,
  SuggestionMenuController,
  useCreateBlockNote,
  BlockNoteViewEditor,
} from '@blocknote/react';
import {
  filterSuggestionItems,
  insertOrUpdateBlockForSlashMenu,
} from '@blocknote/core/extensions';
import { BlockNoteView } from '@blocknote/shadcn';
import { ko } from '@blocknote/core/locales';
import {
  editorSchema,
  type EditorBlock as PartialBlock,
} from '@/features/editor/components/editorSchema';
import {
  blocks,
  blockGroups,
} from '@/features/workspace/__fixtures__/fixtures';
import { Blocks } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import '@blocknote/shadcn/style.css';
import {
  legacyBlocks,
  documentContent,
  blockContent,
} from '@/features/editor/utils/editorContent';
import type { Doc } from '@/features/documents/utils/document';
import { EditorToolbar } from '@/features/editor/components/EditorToolbar';

export type EditorActions = {
  insert: (blocks: PartialBlock[]) => void;
  replace: (text: string) => void;
};
export type RichEditorProps = {
  body: string;
  sections?: Doc['sections'];
  editable?: boolean;
  toolbar?: boolean;
  onChange?: (change: Pick<Doc, 'body' | 'sections'>) => boolean;
  actionsRef?: React.RefObject<EditorActions | null>;
};
export default function RichEditor({
  body,
  sections,
  editable = false,
  toolbar = false,
  onChange,
  actionsRef,
}: RichEditorProps) {
  const source = JSON.stringify({ body, sections });
  const initialContent = sections?.flatMap((section) => section.blocks);
  const editor = useCreateBlockNote({
    schema: editorSchema,
    dictionary: {
      ...ko,
      placeholders: {
        ...ko.placeholders,
        default: '/ 를 눌러 블록을 추가해 보세요',
      },
    },
    initialContent: initialContent?.length
      ? initialContent
      : legacyBlocks(body),
    domAttributes: { editor: { 'aria-label': '문서 본문' } },
  });
  const lastValue = useRef(source);
  const applying = useRef(false);
  const [saveFailed, setSaveFailed] = useState(false);
  useEffect(() => {
    if (source === lastValue.current) return;
    const value = JSON.parse(source) as Pick<Doc, 'body' | 'sections'>;
    const blocks = value.sections?.flatMap((section) => section.blocks);
    applying.current = true;
    editor.transact((transaction) => {
      transaction.setMeta('addToHistory', false);
      editor.replaceBlocks(
        editor.document,
        blocks?.length ? blocks : legacyBlocks(value.body),
      );
    });
    applying.current = false;
    lastValue.current = source;
  }, [editor, source]);
  const insert: EditorActions['insert'] = (blocks) => {
    editor.transact(() => {
      const current = editor.getTextCursorPosition().block;
      const empty = current.type === 'paragraph' && !current.content.length;
      const inserted = empty
        ? editor.replaceBlocks([current], blocks).insertedBlocks
        : editor.insertBlocks(blocks, current, 'after');
      let target = inserted[0];
      while (target?.children?.length) target = target.children[0];
      if (target && !Array.isArray(target.content))
        target = editor.insertBlocks(
          [{ type: 'paragraph' }],
          inserted.at(-1)!,
          'after',
        )[0];
      if (target) editor.setTextCursorPosition(target, 'start');
    });
    editor.focus();
  };
  useEffect(() => {
    if (!actionsRef) return;
    actionsRef.current = {
      insert,
      replace: (text) => {
        editor.replaceBlocks(editor.document, legacyBlocks(text));
        editor.focus();
      },
    };
    return () => {
      actionsRef.current = null;
    };
  });
  const defaultSlashItems = getDefaultReactSlashMenuItems(editor);
  const defaultTitles = new Set(defaultSlashItems.map((item) => item.title));
  const suggestionMenu = editable && (
    <SuggestionMenuController
      triggerCharacter="/"
      getItems={async (query) =>
        filterSuggestionItems(
          [
            ...defaultSlashItems,
            ...blocks.map((name, index) => ({
              title: defaultTitles.has(name) ? `${name} 양식` : name,
              subtext: `Papers ${blockGroups[index]} 블록`,
              aliases: [name.replaceAll(' ', ''), blockGroups[index]],
              group: 'Papers 블록',
              icon: <Blocks size={18} />,
              onItemClick: () => {
                const [first, ...rest] = blockContent(name);
                editor.transact(() => {
                  const inserted = insertOrUpdateBlockForSlashMenu(
                    editor,
                    first,
                  );
                  if (rest.length) editor.insertBlocks(rest, inserted, 'after');
                });
              },
            })),
          ],
          query,
        )
      }
    />
  );
  return (
    <WorkspacePapersEditor>
      <div className="papers-editor" aria-label="문서 본문">
        <BlockNoteView
          editor={editor}
          theme="light"
          editable={editable}
          slashMenu={false}
          renderEditor={!toolbar}
          formattingToolbar={!toolbar}
          onChange={() => {
            if (applying.current || !editable) return;
            const value = documentContent(editor.document);
            if (onChange?.(value)) {
              lastValue.current = JSON.stringify(value);
              setSaveFailed(false);
              return;
            }
            const saved = JSON.parse(lastValue.current) as Pick<
              Doc,
              'body' | 'sections'
            >;
            const blocks = saved.sections?.flatMap((section) => section.blocks);
            applying.current = true;
            editor.transact((transaction) => {
              transaction.setMeta('addToHistory', false);
              editor.replaceBlocks(
                editor.document,
                blocks?.length ? blocks : legacyBlocks(saved.body),
              );
            });
            applying.current = false;
            setSaveFailed(true);
          }}
        >
          {toolbar ? (
            <>
              <EditorToolbar insert={insert} />
              <BlockNoteViewEditor>{suggestionMenu}</BlockNoteViewEditor>
            </>
          ) : (
            suggestionMenu
          )}
        </BlockNoteView>
        {saveFailed && (
          <p role="alert">
            본문을 저장하지 못해 마지막 저장 상태로 복원했어요. 저장 공간을
            확인한 뒤 다시 편집해 주세요.
          </p>
        )}
      </div>
    </WorkspacePapersEditor>
  );
}
