import { z } from 'zod';
import { catalogItemSchema } from '@/features/catalog/schemas/catalog';
import { documentSchema } from '@/features/documents/schemas/document';
import { memberSchema } from '@/features/auth/schemas/session';
import { useDocumentMutations } from '@/features/documents/hooks/useDocumentMutations';
import {
  documentQuery,
  readDocumentComments,
  readDocumentHistory,
} from '@/features/documents/api/documents';
import {
  useWorkspaceDrafts,
  type UncertainComment,
} from '@/providers/DraftProvider';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useSession, refreshSession } from '@/features/auth/api/session';
import { readAllPages } from '@/lib/api/pagination';
import { readApi, clearPrivateQueries } from '@/lib/api/query-client';
import {
  useCallback,
  useEffect,
  useRef,
  useState,
  useSyncExternalStore,
  type SetStateAction,
} from 'react';
import type { EditorActions } from '@/features/editor/components/RichEditor';
import {
  ApiError,
  type Space,
  type ServerDocument,
  type CatalogItem,
  type Member,
} from '@/lib/api/client';
export function useConnectedWorkspace(initialSpaceId = '', initialDocId = '') {
  const session = useSession();
  const account = session.account;
  const documentMutations = useDocumentMutations(account?.user?.id);
  const queryClient = useQueryClient();
  const drafts = useWorkspaceDrafts();
  const [restored, setRestored] = useState(() =>
    account?.user
      ? (() => {
          const saved = drafts.get(account.user.id);
          return !initialDocId || saved?.doc?.id === initialDocId
            ? saved
            : undefined;
        })()
      : undefined,
  );
  const [spaceId, setSpaceId] = useState(
      initialSpaceId || restored?.spaceId || '',
    ),
    [docs, setDocs] = useState<ServerDocument[]>([]),
    [templates, setTemplates] = useState<CatalogItem[]>([]),
    [blocks, setBlocks] = useState<CatalogItem[]>([]),
    [members, setMembers] = useState<Member[]>([]),
    [doc, setDocState] = useState<ServerDocument | null>(restored?.doc ?? null);
  const setDoc = useCallback(
    (next: SetStateAction<ServerDocument | null>) => {
      // Explicitly leaving/discarding this document must clear its draft before
      // navigation unmounts us. Initial mounts must not delete another document.
      if (
        typeof next !== 'function' &&
        doc &&
        next?.id !== doc.id &&
        account?.user &&
        drafts.get(account.user.id)?.doc.id === doc.id
      ) {
        drafts.delete(account.user.id);
      }
      setDocState(next);
    },
    [doc, account?.user, drafts],
  );
  const [error, setError] = useState(''),
    [notice, setNotice] = useState(''),
    [dirty, setDirtyState] = useState(restored?.dirty ?? false),
    [conflict, setConflict] = useState(false),
    [signup, setSignup] = useState(false),
    [inviteUrl, setInviteUrl] = useState(''),
    [catalogTab, setCatalogTab] = useState<'templates' | 'blocks'>('templates'),
    [preview, setPreview] = useState<CatalogItem | null>(null),
    [nextCursor, setNextCursor] = useState<string | null>(null),
    [comments, setComments] = useState<
      { id: string; authorId: string; parentId: string | null; body: string }[]
    >([]),
    [replyTo, setReplyTo] = useState(restored?.replyTo ?? ''),
    [commentBody, setCommentBody] = useState(restored?.commentBody ?? ''),
    [uncertainComment, setUncertainComment] = useState<UncertainComment | null>(
      restored?.uncertainComment ?? null,
    ),
    [history, setHistory] = useState<
      {
        id: string;
        fromStatus: string;
        toStatus: string;
        reason: string | null;
      }[]
    >([]);
  const setDirty = useCallback((next: boolean) => {
    setDirtyState(next);
    if (!next) setRestored(undefined);
  }, []);
  const editorActions = useRef<EditorActions | null>(null);
  useEffect(() => {
    if (!account?.user) return;
    if ((dirty || commentBody.trim()) && doc)
      drafts.set(account.user.id, {
        spaceId,
        doc,
        dirty,
        commentBody,
        replyTo,
        uncertainComment,
      });
    else if (drafts.get(account.user.id)?.doc?.id === doc?.id)
      drafts.delete(account.user.id);
  }, [
    account?.user,
    dirty,
    doc,
    spaceId,
    drafts,
    commentBody,
    replyTo,
    uncertainComment,
  ]);
  const [pageCursor, setPageCursor] = useState<string | undefined>(undefined);
  const lock = useRef(false),
    dirtyRef = useRef(false);
  useEffect(() => {
    dirtyRef.current = dirty || !!commentBody.trim();
  }, [dirty, commentBody]);
  const space = account?.spaces?.find((s) => s.id === spaceId);
  const company =
    account?.companies?.find((c) => c.id === space?.companyId) ??
    account?.companies?.[0];
  const csrf = account?.csrfToken;
  const canEdit =
    !!doc &&
    doc.authorId === account?.user?.id &&
    ['draft', 'rejected'].includes(doc.status);
  const refreshAccount = useCallback(
    () => refreshSession(queryClient),
    [queryClient],
  );
  const inviteToken = useSyncExternalStore(
    subscribeHash,
    readInviteHash,
    () => '',
  );
  // This coordinator also runs reads; retain its lock and draft-aware errors.
  const actionMutation = useMutation({
    mutationFn: (action: () => Promise<void>) => action(),
    retry: false,
  });
  const executeAction = actionMutation.mutateAsync;
  const busy = actionMutation.isPending;
  const run = useCallback(
    async (action: () => Promise<void>) => {
      if (lock.current) return;
      lock.current = true;
      setError('');
      setNotice('');
      try {
        await executeAction(action);
      } catch (e) {
        setError(
          e instanceof Error ? e.message : '요청을 처리하지 못했습니다.',
        );
        if (
          e instanceof ApiError &&
          (e.status === 401 || e.status === 403 || e.status === 404)
        ) {
          // A rejected write must not erase an unsaved draft. The keyed
          // workspace resets local state when the signed-in account changes.
          await clearPrivateQueries(queryClient);
        }
        if (e instanceof ApiError && e.code === 'VERSION_CONFLICT')
          setConflict(true);
      } finally {
        lock.current = false;
      }
    },
    [queryClient, executeAction],
  );
  useEffect(() => {
    const handler = (event: BeforeUnloadEvent) => {
      if (dirtyRef.current) {
        event.preventDefault();
      }
    };
    window.addEventListener('beforeunload', handler);
    return () => window.removeEventListener('beforeunload', handler);
  }, []);
  useEffect(() => {
    if (!initialSpaceId) return;
    const guard = (event: MouseEvent) => {
      if (
        !dirtyRef.current ||
        event.defaultPrevented ||
        event.button !== 0 ||
        event.metaKey ||
        event.ctrlKey ||
        event.shiftKey ||
        event.altKey
      )
        return;
      const link =
        event.target instanceof Element
          ? event.target.closest('a[href]')
          : null;
      if (
        !(link instanceof HTMLAnchorElement) ||
        link.target === '_blank' ||
        link.hasAttribute('download')
      )
        return;
      if (new URL(link.href).pathname === location.pathname) return;
      if (!window.confirm('저장하지 않은 변경을 버리고 이동할까요?')) {
        event.preventDefault();
        event.stopPropagation();
      }
    };
    document.addEventListener('click', guard, true);
    return () => document.removeEventListener('click', guard, true);
  }, [initialSpaceId]);
  const canLeave = () =>
    !dirtyRef.current ||
    window.confirm('저장하지 않은 변경을 버리고 이동할까요?');
  const loadSpace = useCallback(
    async function loadSpace(
      selected: Space,
      cursor?: string | null,
      fresh = true,
    ): Promise<void> {
      const base = '/spaces/' + selected.id;
      const requestedCursor =
        cursor === undefined && selected.id === spaceId
          ? pageCursor
          : (cursor ?? undefined);
      const read = <T>(
        service: 'identity' | 'document',
        path: string,
        schema: z.ZodType<T>,
      ) =>
        readApi<T>(
          queryClient,
          account!.user!.id,
          service,
          path,
          fresh || path.includes('/documents?'),
          schema,
        );
      const [catalog, reusable, people, documents] = await Promise.all([
        readAllPages<CatalogItem>(base + '/templates?limit=100', (path) =>
          read(
            'document',
            path,
            z.object({
              items: z.array(catalogItemSchema),
              nextCursor: z.string().nullable(),
            }),
          ),
        ),
        readAllPages<CatalogItem>(base + '/blocks?limit=100', (path) =>
          read(
            'document',
            path,
            z.object({
              items: z.array(catalogItemSchema),
              nextCursor: z.string().nullable(),
            }),
          ),
        ),
        readAllPages<Member>(
          `/companies/${selected.companyId}/members?limit=100&spaceId=${selected.id}`,
          (path) =>
            read(
              'identity',
              path,
              z.object({
                items: z.array(memberSchema),
                nextCursor: z.string().nullable(),
              }),
            ),
        ),
        selected.role === 'admin'
          ? Promise.resolve({ items: [] as ServerDocument[], nextCursor: null })
          : read<{ items: ServerDocument[]; nextCursor: string | null }>(
              'document',
              base +
                '/documents?limit=30' +
                (requestedCursor
                  ? '&cursor=' + encodeURIComponent(requestedCursor)
                  : ''),
              z.object({
                items: z.array(documentSchema),
                nextCursor: z.string().nullable(),
              }),
            ),
      ]);
      if (requestedCursor && !documents.items.length) {
        await loadSpace(selected, null, fresh);
        return;
      }
      setPageCursor(requestedCursor);
      setTemplates(catalog.items);
      setBlocks(reusable.items);
      setMembers(people.items);
      setDocs(documents.items);
      setNextCursor(documents.nextCursor);
    },
    [queryClient, account, spaceId, pageCursor],
  );
  const refreshContext = useCallback(async () => {
    if (!space) return;
    await loadSpace(space);
    if (!doc) return;
    const base = `/spaces/${space.id}/documents/${doc.id}`;
    const [replies, events] = await Promise.all([
      readDocumentComments(base + '/comments'),
      readDocumentHistory(space.id, doc!.id),
    ]);
    setComments(replies.items);
    setHistory(events.items);
  }, [space, doc, loadSpace]);
  const restoreStarted = useRef(false);
  useEffect(() => {
    if (!restored || !space || restoreStarted.current) return;
    restoreStarted.current = true;
    void run(refreshContext);
  }, [restored, space, run, refreshContext]);
  function discardComment() {
    if (!dirty) setRestored(undefined);
    setCommentBody('');
    setUncertainComment(null);
    setReplyTo('');
  }
  async function selectSpace(selected: Space) {
    if (!canLeave()) return;
    await run(async () => {
      await loadSpace(selected, null, false);
      setSpaceId(selected.id);
      setDoc(null);
      discardComment();
      setPreview(null);
      setDirty(false);
      setConflict(false);
    });
  }
  async function openDocument(id: string) {
    if (!space || !canLeave()) return;
    await run(async () => {
      const base = `/spaces/${space.id}/documents/${id}`;
      const [value, replies, events] = await Promise.all([
        queryClient.fetchQuery(documentQuery(account!.user!.id, space.id, id)),
        readDocumentComments(base + '/comments'),
        readDocumentHistory(space.id, id),
      ]);
      discardComment();
      setDoc(value);
      setComments(replies.items);
      setHistory(events.items);
      setDirty(false);
      setConflict(false);
      setPreview(null);
    });
  }
  async function createDocument(templateId?: string) {
    if (!space || !canLeave()) return;
    await run(async () => {
      const value = await documentMutations.create.mutateAsync({
        spaceId: space.id,
        input: { title: '', ...(templateId ? { templateId } : {}) },
      });
      setDoc(value);
      setDirty(false);
      discardComment();
      setConflict(false);
      setComments([]);
      setHistory([]);
      setPreview(null);
      await loadSpace(space);
    });
  }
  async function save() {
    if (!space || !doc) return;
    await run(async () => {
      const saved = await documentMutations.save.mutateAsync({
        spaceId: space.id,
        id: doc.id,
        input: {
          version: doc.version,
          title: doc.title,
          content: doc.content,
          reviewerId: doc.reviewerId,
          referenceIds: doc.referenceIds,
        },
      });
      setDoc(saved);
      setDirty(false);
      setConflict(false);
      setNotice('저장했어요.');
      await loadSpace(space);
    });
  }
  async function transition(
    action: 'review-request' | 'approve' | 'reject',
    reason?: string,
  ) {
    if (!space || !doc) return;
    if (dirty) {
      setError('먼저 변경 내용을 저장해 주세요.');
      return;
    }
    await run(async () => {
      const updated = await documentMutations.transition.mutateAsync({
        spaceId: space.id,
        id: doc.id,
        action,
        version: doc.version,
        reason,
      });
      setDoc(updated);
      await loadSpace(space);
      const events = await readDocumentHistory(space.id, doc.id);
      setHistory(events.items);
      const replies = await readDocumentComments(
        `/spaces/${space.id}/documents/${doc.id}/comments`,
      );
      setComments(replies.items);
      setNotice('문서 상태를 변경했어요.');
    });
  }
  function update(change: Partial<ServerDocument>) {
    setDoc((current) => (current ? { ...current, ...change } : null));
    setDirty(true);
  }

  return {
    account,
    restored: !!restored,
    hasUnsaved: dirty || !!commentBody.trim(),
    commentBody,
    setCommentBody,
    uncertainComment,
    setUncertainComment,
    discardComment,
    refreshContext,
    spaceId,
    setSpaceId,
    docs,
    templates,
    blocks,
    members,
    doc,
    setDoc,
    error: error || session.error?.message || '',
    setError,
    busy,
    notice,
    setNotice,
    dirty,
    setDirty,
    conflict,
    setConflict,
    signup,
    setSignup,
    inviteToken,
    inviteUrl,
    setInviteUrl,
    catalogTab,
    setCatalogTab,
    preview,
    setPreview,
    nextCursor,
    hasPreviousPage: !!pageCursor,
    comments,
    setComments,
    replyTo,
    setReplyTo,
    history,
    editorActions,
    space,
    company,
    csrf,
    canEdit,
    refreshAccount,
    run,
    canLeave,
    loadSpace,
    selectSpace,
    openDocument,
    createDocument,
    createDocumentMutation: documentMutations.create.mutateAsync,
    deleteDocumentMutation: documentMutations.remove.mutateAsync,
    save,
    transition,
    update,
  };
}
export type ConnectedState = ReturnType<typeof useConnectedWorkspace>;

function subscribeHash(callback: () => void) {
  window.addEventListener('hashchange', callback);
  return () => window.removeEventListener('hashchange', callback);
}
function readInviteHash() {
  return new URLSearchParams(window.location.hash.slice(1)).get('invite') ?? '';
}
