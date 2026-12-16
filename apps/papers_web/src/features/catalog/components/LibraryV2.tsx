'use client';
import { editorDocumentBody } from '@/features/editor/utils/documentBody';
import { libraryBlocks } from '../utils/libraryBlocks';
import { useRef, useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useRouter } from 'next/navigation';
import { type LibraryItem, type DocumentBlock } from '@papers/schemas';
import { useAuthenticatedIdentity } from '@/features/auth/components/WorkspaceAuth';
import { Button, Input, FormSelect } from '@/components/ui';
import { DynamicEditor } from '@/features/editor/components/DynamicEditor';
import type { EditorBlock } from '@/features/editor/components/editorSchema';
import { documentContent } from '@/features/editor/utils/editorContent';
import {
  createDocumentV2,
  documentListKey,
} from '@/features/documents/api/documents-v2';
import { TemplateEditorDialog } from './TemplateEditorDialog';
import {
  libraryKey,
  listLibrary,
  readLibrary,
  recentLibrary,
  saveLibrary,
  libraryAction,
} from '../api/library-v2';
export function LibraryV2({
  kind,
  onInsert,
}: {
  kind: 'template' | 'block';
  onInsert?: (blocks: DocumentBlock[]) => void;
}) {
  const session = useAuthenticatedIdentity()!;
  const router = useRouter();
  const cache = useQueryClient();
  const [query, setQuery] = useState('');
  const [filter, setFilter] = useState('all');
  const [scope, setScope] = useState('personal');
  const [selected, setSelected] = useState<string | null>(null);
  const [editing, setEditing] = useState<LibraryItem | 'new' | null>(null);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const pending = useRef(false);
  const list = useQuery({
    queryKey: [...libraryKey, session.user.id, kind, filter, query],
    queryFn: ({ signal }) =>
      filter === 'recent'
        ? recentLibrary(kind, session.user.department_key!, signal)
        : listLibrary(
            new URLSearchParams({
              item_type: kind,
              q: query,
              ...(filter === 'favorite'
                ? { favorite: 'true' }
                : filter === 'all'
                  ? {}
                  : { scope: filter }),
            }).toString(),
            signal,
          ),
  });
  const detail = useQuery({
    queryKey: [...libraryKey, session.user.id, 'detail', selected],
    enabled: !!selected,
    queryFn: ({ signal }) => readLibrary(selected!, signal),
  });
  const refresh = () => cache.invalidateQueries({ queryKey: libraryKey });
  async function run(action: () => Promise<void>) {
    if (pending.current) return;
    pending.current = true;
    setBusy(true);
    setError('');
    try {
      await action();
    } catch (e) {
      setError(
        e instanceof Error
          ? e.message
          : '처리하지 못했어요. 다시 시도해 주세요.',
      );
    } finally {
      pending.current = false;
      setBusy(false);
    }
  }
  const item = detail.data;
  const label = kind === 'template' ? '템플릿' : '블록';
  return (
    <section className="mx-auto grid w-full max-w-6xl gap-5 p-4 sm:p-8">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-2xl font-bold">{label} 라이브러리</h1>
        <Button
          disabled={busy}
          onClick={() => {
            setScope('personal');
            setEditing('new');
          }}
        >
          새 {label}
        </Button>
      </div>
      <p className="text-sm text-muted-foreground">
        공통 양식과 우리 부서의 양식을 찾아 사용하세요.
      </p>
      <div className="flex flex-wrap gap-3">
        <Input
          aria-label="양식 검색"
          placeholder="이름·설명 검색"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
        />
        <FormSelect
          aria-label="양식 필터"
          value={filter}
          onValueChange={setFilter}
        >
          <option value="all">전체</option>
          <option value="common">공통</option>
          <option value={session.user.department_key!}>내 부서</option>
          <option value="personal">개인</option>
          <option value="favorite">즐겨찾기</option>
          <option value="recent">최근 사용</option>
        </FormSelect>
      </div>
      {error && (
        <p role="alert" className="text-destructive">
          {error}
        </p>
      )}
      {list.isPending ? (
        <p role="status">양식을 불러오는 중…</p>
      ) : list.isError ? (
        <div role="alert">
          {list.error.message}
          <Button onClick={() => void list.refetch()}>다시 시도</Button>
        </div>
      ) : (
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {list.data.items
            .filter(
              (i) =>
                filter !== 'recent' ||
                [i.name, i.description].join(' ').includes(query),
            )
            .map((i) => (
              <button
                key={i.id}
                className="rounded-2xl border border-border bg-white p-5 text-left hover:border-primary"
                onClick={() => setSelected(i.id)}
              >
                <strong>
                  {i.favorite ? '★ ' : ''}
                  {i.name}
                </strong>
                <p className="mt-2 text-sm text-muted-foreground">
                  {i.description}
                </p>
                <p className="mt-3 text-xs text-muted-foreground">
                  {i.category_label} ·{' '}
                  {i.scope === 'personal'
                    ? '개인'
                    : i.scope === 'common'
                      ? '공통'
                      : '부서'}
                  {i.readonly ? ' · 기본 양식' : ''}
                </p>
              </button>
            ))}
          {list.data.items.length === 0 && <p>표시할 양식이 없어요.</p>}
        </div>
      )}
      {selected && (
        <section className="grid gap-4 rounded-2xl border border-border bg-white p-5">
          <Button variant="ghost" onClick={() => setSelected(null)}>
            미리보기 닫기
          </Button>
          {detail.isPending ? (
            <p>불러오는 중…</p>
          ) : detail.isError ? (
            <div role="alert">
              {detail.error.message}
              <Button onClick={() => void detail.refetch()}>다시 시도</Button>
            </div>
          ) : (
            item && (
              <>
                <h2 className="text-xl font-bold">{item.name}</h2>
                <div className="flex flex-wrap gap-2">
                  <Button
                    disabled={busy}
                    variant="outline"
                    onClick={() =>
                      void run(async () => {
                        await libraryAction(
                          item.id,
                          item.favorite ? 'unfavorite' : 'favorite',
                          session,
                        );
                        await refresh();
                      })
                    }
                  >
                    {item.favorite ? '즐겨찾기 해제' : '즐겨찾기 추가'}
                  </Button>
                  {!item.readonly && item.author?.id === session.user.id && (
                    <>
                      <Button
                        disabled={busy}
                        onClick={() => {
                          setScope(item.scope);
                          setEditing(item);
                        }}
                      >
                        양식 수정
                      </Button>
                      <Button
                        disabled={busy}
                        variant="outline"
                        onClick={() => {
                          if (
                            window.confirm(
                              '이 양식을 삭제할까요? 이미 만든 문서는 유지됩니다.',
                            )
                          )
                            void run(async () => {
                              await libraryAction(item.id, 'delete', session);
                              setSelected(null);
                              await refresh();
                            });
                        }}
                      >
                        양식 삭제
                      </Button>
                    </>
                  )}
                  {kind === 'template' ? (
                    <Button
                      disabled={busy}
                      onClick={() =>
                        void run(async () => {
                          const doc = await createDocumentV2(
                            { title: item.name, template_id: item.id },
                            session,
                          );
                          void cache.invalidateQueries({
                            queryKey: documentListKey,
                          });
                          void refresh();
                          router.push('/documents/' + doc.id);
                        })
                      }
                    >
                      이 양식으로 시작
                    </Button>
                  ) : onInsert ? (
                    <Button
                      disabled={busy}
                      onClick={() =>
                        void run(async () => {
                          const fresh = await readLibrary(item.id);
                          await libraryAction(item.id, 'use', session);
                          onInsert(libraryBlocks(fresh.content_blocks));
                          void refresh();
                        })
                      }
                    >
                      문서에 블록 추가
                    </Button>
                  ) : (
                    <p className="text-sm text-muted-foreground">
                      문서 수정 화면의 블록 라이브러리에서 추가할 수 있어요.
                    </p>
                  )}
                </div>
                <DynamicEditor
                  key={item.id + ':' + item.version}
                  {...documentContent(item.content_blocks as EditorBlock[])}
                  editable={false}
                />
              </>
            )
          )}
        </section>
      )}
      {editing && (
        <>
          <TemplateEditorDialog
            scopeField={
              <label className="grid gap-2 text-sm">
                저장 범위
                <FormSelect value={scope} onValueChange={setScope}>
                  <option value="personal">개인</option>
                  <option value={session.user.department_key!}>내 부서</option>
                </FormSelect>
              </label>
            }
            key={editing === 'new' ? 'new' : editing.id}
            initial={
              editing === 'new'
                ? {
                    id: 'new',
                    kind,
                    name: '',
                    description: '',
                    body: '',
                    sections: [],
                  }
                : {
                    id: editing.id,
                    kind,
                    name: editing.name,
                    description: editing.description,
                    ...documentContent(editing.content_blocks as EditorBlock[]),
                  }
            }
            nameTaken={() => false}
            onClose={() => {
              setEditing(null);
              if (selected) void detail.refetch();
            }}
            onSave={async (draft) => {
              const saved = await saveLibrary(
                {
                  name: draft.name,
                  description: draft.description,
                  scope: scope as LibraryItem['scope'],
                  category_label:
                    editing === 'new' ? '사용자 양식' : editing.category_label,
                  content_blocks: editorDocumentBody(
                    draft.sections?.flatMap((s) => s.blocks) ?? [],
                  ),
                  ...(editing === 'new'
                    ? { item_type: kind }
                    : { version: editing.version }),
                },
                session,
                editing === 'new' ? undefined : editing.id,
              );
              setSelected(saved.id);
              setEditing(null);
              await refresh();
              return true;
            }}
          />
        </>
      )}
    </section>
  );
}
