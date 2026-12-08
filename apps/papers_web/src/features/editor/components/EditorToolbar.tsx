import { subscribeToolbar } from '../hooks/toolbarSubscription';
import { marketingClassNames } from '@/features/marketing/components/marketingStyles';
import { catalogClassNames } from '@/features/catalog/components/catalogStyles';
import { managementClassNames } from '@/components/common/ManagementStyles';

import {
  EditorFormattingToolbar,
  EditorToolbarDivider,
} from '@/features/editor/components/EditorLayout';
import {
  WorkspaceField,
  WorkspaceActions,
} from '@/features/workspace/components/WorkspacePrimitives';
import { useState, useSyncExternalStore } from 'react';
import { createPortal } from 'react-dom';
import { useBlockNoteEditor, useEditorState } from '@blocknote/react';
import {
  ListOrdered,
  Quote,
  Undo2,
  Redo2,
  Bold,
  Italic,
  Underline,
  Strikethrough,
  List,
  ListChecks,
  Table2,
  Image as ImageIcon,
  Link as LinkIcon,
} from 'lucide-react';
import { WorkspaceDialog } from '@/features/workspace/components/WorkspaceDialog';
import { Button } from '@/components/ui';
import type { EditorActions } from '@/features/editor/components/RichEditor';

export function EditorToolbar({ insert }: { insert: EditorActions['insert'] }) {
  const editor = useBlockNoteEditor();
  const { styles, blockType } = useEditorState({
    editor,
    selector: ({ editor }) => {
      const block = editor.getTextCursorPosition().block;
      return {
        styles: editor.getActiveStyles(),
        blockType:
          editor.isFocused() && block.type === 'heading'
            ? String(block.props.level)
            : 'paragraph',
      };
    },
  });
  const [link, setLink] = useState<{ url: string; text: string } | null>(null);
  const [linkError, setLinkError] = useState('');
  const target = useSyncExternalStore(
    subscribeToolbar,
    () => document.getElementById('document-toolbar'),
    () => null,
  );
  const toolbar = (
    <EditorFormattingToolbar>
      <div
        className={catalogClassNames('writeFormattingToolbar')}
        role="toolbar"
        aria-label="문서 서식"
      >
        <select
          aria-label="본문 유형"
          value={blockType}
          onChange={(event) => {
            const value = event.target.value;
            editor.updateBlock(
              editor.getTextCursorPosition().block,
              value === 'paragraph'
                ? { type: 'paragraph' }
                : {
                    type: 'heading',
                    props: { level: Number(value) as 1 | 2 | 3 },
                  },
            );
            editor.focus();
          }}
        >
          <option value="paragraph">본문</option>
          <option value="1">제목 1</option>
          <option value="2">제목 2</option>
          <option value="3">제목 3</option>
        </select>
        <EditorToolbarDivider>
          <span className={'writeToolbarDivider'} />
        </EditorToolbarDivider>
        {(
          [
            ['bold', '굵게', Bold],
            ['italic', '기울임', Italic],
            ['underline', '밑줄', Underline],
            ['strike', '취소선', Strikethrough],
          ] as const
        ).map(([style, label, Icon]) => (
          <button
            key={style}
            type="button"
            aria-label={label}
            title={label}
            aria-pressed={!!styles[style]}
            onMouseDown={(e) => e.preventDefault()}
            onClick={() => {
              editor.focus();
              editor.toggleStyles({ [style]: true });
            }}
          >
            <Icon size={15} />
          </button>
        ))}
        <EditorToolbarDivider>
          <span className={'writeToolbarDivider'} />
        </EditorToolbarDivider>
        <button
          type="button"
          aria-label="글머리 목록"
          title="글머리 목록"
          onMouseDown={(e) => e.preventDefault()}
          onClick={() => {
            editor.updateBlock(editor.getTextCursorPosition().block, {
              type: 'bulletListItem',
            });
            editor.focus();
          }}
        >
          <List size={16} />
        </button>
        {(
          [
            ['numberedListItem', '번호 목록', ListOrdered],
            ['quote', '인용', Quote],
          ] as const
        ).map(([type, label, Icon]) => (
          <button
            key={type}
            type="button"
            aria-label={label}
            title={label}
            onMouseDown={(e) => e.preventDefault()}
            onClick={() => {
              editor.updateBlock(editor.getTextCursorPosition().block, {
                type,
              });
              editor.focus();
            }}
          >
            <Icon size={15} />
          </button>
        ))}
        <button
          type="button"
          aria-label="실행 취소"
          title="실행 취소"
          onMouseDown={(e) => e.preventDefault()}
          onClick={() => editor.undo()}
        >
          <Undo2 size={15} />
        </button>
        <button
          type="button"
          aria-label="다시 실행"
          title="다시 실행"
          onMouseDown={(e) => e.preventDefault()}
          onClick={() => editor.redo()}
        >
          <Redo2 size={15} />
        </button>
        <button
          type="button"
          aria-label="체크리스트 삽입"
          title="체크리스트"
          onMouseDown={(e) => e.preventDefault()}
          onClick={() => insert([{ type: 'checkListItem', content: '' }])}
        >
          <ListChecks size={16} />
        </button>
        <button
          type="button"
          aria-label="표 삽입"
          title="표"
          onMouseDown={(e) => e.preventDefault()}
          onClick={() =>
            insert([
              {
                type: 'table',
                content: {
                  type: 'tableContent',
                  rows: [
                    { cells: ['', '', ''] },
                    { cells: ['', '', ''] },
                    { cells: ['', '', ''] },
                  ],
                },
              },
            ])
          }
        >
          <Table2 size={15} />
        </button>
        <button
          type="button"
          aria-label="이미지 삽입"
          title="이미지"
          onMouseDown={(e) => e.preventDefault()}
          onClick={() => insert([{ type: 'image' }])}
        >
          <ImageIcon size={15} />
        </button>
        <button
          type="button"
          aria-label="링크 삽입"
          title="링크"
          onMouseDown={(e) => e.preventDefault()}
          onClick={() => {
            setLinkError('');
            setLink({
              url: editor.getSelectedLinkUrl() ?? '',
              text: editor.getSelectedText(),
            });
          }}
        >
          <LinkIcon size={15} />
        </button>
      </div>
    </EditorFormattingToolbar>
  );
  return (
    <>
      {target ? createPortal(toolbar, target) : toolbar}
      <WorkspaceDialog
        open={link !== null}
        onOpenChange={(open) => {
          if (!open) setLink(null);
        }}
        title="링크 삽입"
      >
        {link && (
          <form
            onSubmit={(event) => {
              event.preventDefault();
              if (!/^(https?:\/\/|mailto:)/i.test(link.url.trim())) {
                setLinkError(
                  'https:// 또는 mailto:로 시작하는 주소를 입력해 주세요.',
                );
                return;
              }
              editor.focus();
              editor.createLink(link.url.trim(), link.text || undefined);
              setLink(null);
            }}
          >
            <WorkspaceField>
              <label className={managementClassNames('field')}>
                표시할 텍스트
                <input
                  value={link.text}
                  onChange={(e) => setLink({ ...link, text: e.target.value })}
                />
              </label>
            </WorkspaceField>
            <WorkspaceField>
              <label className={managementClassNames('field')}>
                링크 주소
                <input
                  required
                  value={link.url}
                  placeholder="https://"
                  onChange={(e) => {
                    setLink({ ...link, url: e.target.value });
                    setLinkError('');
                  }}
                />
              </label>
            </WorkspaceField>
            {linkError && <p role="alert">{linkError}</p>}
            <WorkspaceActions>
              <div
                className={marketingClassNames(
                  catalogClassNames(managementClassNames('actions')),
                )}
              >
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => setLink(null)}
                >
                  취소
                </Button>
                <Button>적용</Button>
              </div>
            </WorkspaceActions>
          </form>
        )}
      </WorkspaceDialog>
    </>
  );
}
