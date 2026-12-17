'use client';
import { editorDocumentBody } from '@/features/editor/utils/documentBody';
import { libraryBlocks } from '../utils/libraryBlocks';
import { useRef, useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useRouter } from 'next/navigation';
import { type LibraryItem, type DocumentBlock } from '@papers/schemas';
import { useAuthenticatedIdentity } from '@/features/auth/components/WorkspaceAuth';
import {
  Button,
  FormSelect,
  Tabs,
  TabsList,
  TabsTrigger,
} from '@/components/ui';
import { Blocks, FileText, Plus, Search } from 'lucide-react';
import { Workspace } from '@/features/workspace/components/UI';
import { ScrollFade } from '@/components/common/ScrollFade';
import { catalogClassNames } from './catalogStyles';
import { galleryLayout } from './galleryLayout';
import { GalleryCard } from './GalleryCard';
import { LibraryPreview } from './LibraryPreview';
import { LibraryAssistantBanner } from './LibraryAssistantBanner';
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
  const [duplicate, setDuplicate] = useState(false);
  const [visible, setVisible] = useState(15);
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
  const items = (list.data?.items ?? []).filter(
    (i) =>
      filter !== 'recent' || [i.name, i.description].join(' ').includes(query),
  );
  const tabs = [
    ['all', '전체'],
    ['personal', `내 ${label}`],
    ['favorite', '즐겨찾기'],
    ['common', '공통'],
    [session.user.department_key!, '내 부서'],
    ['recent', '최근 사용'],
  ];
  const favorite = (id: string, active: boolean) =>
    void run(async () => {
      await libraryAction(id, active ? 'unfavorite' : 'favorite', session);
      await refresh();
    });
  const useItem = () =>
    item &&
    void run(async () => {
      if (kind === 'template') {
        const doc = await createDocumentV2(
          { title: item.name, template_id: item.id },
          session,
        );
        void cache.invalidateQueries({ queryKey: documentListKey });
        void refresh();
        router.push('/documents/' + doc.id);
      } else if (onInsert) {
        const fresh = await readLibrary(item.id);
        await libraryAction(item.id, 'use', session);
        onInsert(libraryBlocks(fresh.content_blocks));
        void refresh();
      }
    });
  return (
    <Workspace title={label} space={session.user.department_key!}>
      {error && (
        <p role="alert" className="text-sm text-destructive">
          {error}
        </p>
      )}
      <div
        data-catalog-scope={session.user.department_key}
        className={catalogClassNames('libraryCanvas')}
      >
        <div className={catalogClassNames('libraryCollection')}>
          <LibraryAssistantBanner />
          <div className="my-4">
            <label className="flex h-10 w-full items-center gap-2 rounded-lg bg-muted/60 px-3 sm:w-[min(65%,420px)]">
              <Search size={16} aria-hidden />
              <input
                className="h-full min-w-0 w-full border-0 bg-transparent text-sm outline-none"
                aria-label="검색"
                placeholder={`${label} 이름 검색`}
                value={query}
                maxLength={120}
                onChange={(e) => {
                  setQuery(e.target.value);
                  setVisible(15);
                }}
              />
            </label>
          </div>
          <div className="mb-5 flex min-w-0 items-center gap-3">
            <Tabs
              className="min-w-0 flex-1 rounded-lg bg-muted"
              value={filter}
              onValueChange={(v) => {
                setFilter(v);
                setVisible(15);
              }}
            >
              <ScrollFade className="rounded-lg">
                <TabsList className="h-auto w-max flex-nowrap justify-start gap-1 bg-transparent p-1">
                  {tabs.map(([value, title]) => (
                    <TabsTrigger
                      key={value}
                      value={value}
                      className="h-8 flex-none whitespace-nowrap px-3 text-xs"
                    >
                      {title}
                    </TabsTrigger>
                  ))}
                </TabsList>
              </ScrollFade>
            </Tabs>
            <Button
              className="h-9 shrink-0 text-xs"
              variant="outline"
              disabled={busy}
              onClick={() => {
                setDuplicate(false);
                setScope('personal');
                setEditing('new');
              }}
            >
              <Plus size={16} />새 {label}
            </Button>
          </div>
          {list.isPending ? (
            <p
              role="status"
              className="py-16 text-center text-muted-foreground"
            >
              양식을 불러오는 중…
            </p>
          ) : list.isError ? (
            <div role="alert">
              {list.error.message}
              <Button onClick={() => void list.refetch()}>다시 시도</Button>
            </div>
          ) : (
            <div className={catalogClassNames('libraryLayout')}>
              <div className={galleryLayout.grid}>
                {items.slice(0, visible).map((i, index) => (
                  <RemoteGalleryCard
                    key={i.id}
                    principal={session.user.id}
                    item={i}
                    index={index}
                    selected={selected === i.id}
                    choose={() => setSelected(i.id)}
                    toggleStar={() => favorite(i.id, i.favorite)}
                    busy={busy}
                  />
                ))}
                {!items.length && (
                  <div className={catalogClassNames('libraryEmpty')}>
                    <p>맞는 {label}이 없어요</p>
                    <Button
                      variant="outline"
                      onClick={() => {
                        setFilter('all');
                        setQuery('');
                      }}
                    >
                      전체 {label} 보기
                    </Button>
                  </div>
                )}
                {kind === 'template' &&
                  !query &&
                  filter === 'all' &&
                  visible >= items.length && (
                    <Button
                      variant="outline"
                      className="flex h-full min-h-44 w-full flex-col items-center justify-center gap-3 rounded-xl border border-dashed border-muted-foreground/40 bg-transparent text-xs text-muted-foreground shadow-none hover:bg-muted/30"
                      onClick={() => {
                        setDuplicate(false);
                        setScope('personal');
                        setEditing('new');
                      }}
                    >
                      <Plus size={20} />새 템플릿 만들기
                    </Button>
                  )}
              </div>
            </div>
          )}
          {visible < items.length && (
            <div className={catalogClassNames('libraryLoadMore')}>
              <Button variant="ghost" onClick={() => setVisible((v) => v + 15)}>
                더 보기 ({visible} / {items.length})
              </Button>
            </div>
          )}
        </div>
        {!selected ? (
          <aside
            style={{ background: '#f8f9fb', borderRadius: 12 }}
            className={catalogClassNames('libraryPreview libraryIntro')}
          >
            <span className={catalogClassNames('libraryIntroIcon')}>
              {kind === 'template' ? (
                <FileText size={26} />
              ) : (
                <Blocks size={26} />
              )}
            </span>
            <h2>
              {kind === 'template'
                ? '어떤 문서를 만들까요?'
                : '필요한 블록을 골라보세요'}
            </h2>
            <p>
              왼쪽에서 양식을 선택하면 여기에서 실제 구성을 살펴볼 수 있어요.
            </p>
            <ol>
              <li>업무에 맞는 양식 찾기</li>
              <li>본문 미리보기로 구성 확인하기</li>
              <li>사용하거나 복제해서 내 양식 만들기</li>
            </ol>
          </aside>
        ) : detail.isPending ? (
          <aside className={catalogClassNames('libraryPreview')} role="status">
            양식을 불러오는 중…
          </aside>
        ) : detail.isError ? (
          <aside className={catalogClassNames('libraryPreview')} role="alert">
            {detail.error.message}
            <Button onClick={() => void detail.refetch()}>다시 시도</Button>
          </aside>
        ) : (
          item && (
            <LibraryPreview
              busy={busy}
              name={item.name}
              description={item.description}
              label={item.category_label}
              content={documentContent(item.content_blocks as EditorBlock[])}
              template={kind === 'template'}
              starred={item.favorite}
              toggleStar={() => favorite(item.id, item.favorite)}
              onClose={() => setSelected(null)}
              href="#"
              onCreate={useItem}
              disabledReason={
                busy
                  ? '처리 중이에요…'
                  : kind === 'block' && !onInsert
                    ? '문서 수정 화면의 블록 라이브러리에서 추가할 수 있어요.'
                    : undefined
              }
              onEdit={
                !item.readonly && item.author?.id === session.user.id
                  ? () => {
                      setDuplicate(false);
                      setScope(item.scope);
                      setEditing(item);
                    }
                  : undefined
              }
              onDelete={
                !item.readonly && item.author?.id === session.user.id
                  ? () => {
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
                    }
                  : undefined
              }
              onDuplicate={() => {
                setDuplicate(true);
                setScope('personal');
                setEditing(item);
              }}
            />
          )
        )}
      </div>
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
                    id: duplicate ? 'new' : editing.id,
                    kind,
                    name: duplicate ? editing.name + ' 복사본' : editing.name,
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
                  ...(editing === 'new' || duplicate
                    ? { item_type: kind }
                    : { version: editing.version }),
                },
                session,
                editing === 'new' || duplicate ? undefined : editing.id,
              );
              setSelected(saved.id);
              setEditing(null);
              await refresh();
              return true;
            }}
          />
        </>
      )}
    </Workspace>
  );
}

function RemoteGalleryCard({
  principal,
  item,
  index,
  selected,
  choose,
  toggleStar,
  busy,
}: {
  principal: string;
  item: import('@papers/schemas').LibrarySummary;
  index: number;
  selected: boolean;
  choose: () => void;
  toggleStar: () => void;
  busy: boolean;
}) {
  const detail = useQuery({
    queryKey: [...libraryKey, principal, 'detail', item.id],
    queryFn: ({ signal }) => readLibrary(item.id, signal),
  });
  return (
    <div aria-busy={detail.isPending}>
      <GalleryCard
        id={item.id}
        name={item.name}
        content={
          detail.data
            ? documentContent(detail.data.content_blocks as EditorBlock[])
            : { body: '', sections: [] }
        }
        metadata={{
          category: item.category_label,
          author: item.author?.name ?? 'Papers',
        }}
        template={item.item_type === 'template'}
        index={index}
        selected={selected}
        starred={item.favorite}
        choose={choose}
        toggleStar={busy ? undefined : toggleStar}
      />
      {detail.isError && (
        <p className="text-xs text-muted-foreground">
          미리보기를 불러오지 못했어요. 선택해서 다시 시도해 주세요.
        </p>
      )}
    </div>
  );
}
