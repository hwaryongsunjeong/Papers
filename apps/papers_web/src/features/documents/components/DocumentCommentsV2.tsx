'use client';
// 기존 코멘트 디자인(DocumentComments·DocumentCommentEntry)을 따른다:
// 헤더 → 원댓글별 묶음(아바타·이름·역할 칩·시각·본문, 답글은 들여 쓴 묶음) → 하단 입력 상자.
import { homeKey } from '@/features/home/api/home-v2';
import { type KeyboardEvent, useId, useRef, useState } from 'react';
import { useInfiniteQuery, useQueryClient } from '@tanstack/react-query';
import {
  updateDocumentCommentRequestSchema,
  type DocumentComment,
} from '@papers/schemas';
import {
  Button,
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from '@/components/ui';
import { UserAvatar } from '@/components/common/UserAvatar';
import { useAuthenticatedIdentity } from '@/features/auth/components/WorkspaceAuth';
import {
  documentFeedKey,
  notificationKey,
  readDocumentCommentsV2,
  createDocumentCommentV2,
  updateDocumentCommentV2,
  deleteDocumentCommentV2,
} from '../api/feeds-v2';

const roleLabel = { author: '작성자', reviewer: '리뷰어', cc: '참조자' };
const when = (value: string) =>
  new Date(value).toLocaleString('ko-KR', {
    timeZone: 'Asia/Seoul',
    month: 'numeric',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
// 전역 preflight가 없어 버튼 기본 테두리·배경을 직접 지운다.
const textButton =
  'inline-flex h-[26px] items-center border-0 bg-transparent p-0 text-xs leading-[18px] cursor-pointer hover:underline disabled:cursor-default disabled:text-[#a9a4ad] disabled:no-underline';
const failure = (error: unknown, fallback: string) =>
  error instanceof Error ? error.message : fallback;
const isSubmitKey = (event: KeyboardEvent) =>
  event.key === 'Enter' &&
  (event.metaKey || event.ctrlKey) &&
  !event.nativeEvent.isComposing;

function EditForm({
  initial,
  label,
  onCancel,
  onSave,
}: {
  initial: string;
  label: string;
  onCancel: () => void;
  onSave: (text: string) => Promise<void>;
}) {
  const [text, setText] = useState(initial);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const pending = useRef(false);
  const save = async () => {
    if (pending.current) return;
    const parsed = updateDocumentCommentRequestSchema.safeParse({ text });
    if (!parsed.success) {
      setError(parsed.error.issues[0].message);
      return;
    }
    pending.current = true;
    setBusy(true);
    setError('');
    try {
      await onSave(parsed.data.text);
    } catch (error) {
      setError(failure(error, '댓글을 저장하지 못했어요.'));
    } finally {
      pending.current = false;
      setBusy(false);
    }
  };
  return (
    <div className="mt-2 grid gap-2">
      <textarea
        aria-label={label}
        autoFocus
        maxLength={4000}
        value={text}
        disabled={busy}
        aria-invalid={!!error}
        onChange={(event) => setText(event.target.value)}
        onKeyDown={(event) => {
          if (event.key === 'Escape') onCancel();
          if (isSubmitKey(event)) {
            event.preventDefault();
            void save();
          }
        }}
        className="w-full rounded-lg border border-border bg-background p-2 text-sm leading-5"
      />
      {error && (
        <p role="alert" className="m-0 text-xs text-destructive">
          {error}
        </p>
      )}
      <div className="flex justify-end gap-2">
        <Button size="sm" variant="ghost" disabled={busy} onClick={onCancel}>
          취소
        </Button>
        <Button
          size="sm"
          disabled={busy || !text.trim()}
          onClick={() => void save()}
        >
          {busy ? '저장 중…' : '저장'}
        </Button>
      </div>
    </div>
  );
}

function CommentEntry({
  item,
  reply,
  orphanReply,
  canReply,
  onReply,
  onChanged,
  onDelete,
}: {
  item: DocumentComment;
  reply: boolean;
  /** 원댓글이 아직 불러와지지 않은 답글 */
  orphanReply: boolean;
  canReply: boolean;
  onReply: () => void;
  onChanged: () => Promise<void>;
  onDelete: (comment: DocumentComment) => void;
}) {
  const session = useAuthenticatedIdentity()!;
  const [editing, setEditing] = useState(false);
  const own =
    session.user.role !== 'ADMIN' &&
    session.user.id === item.author.id &&
    !item.deleted;
  const role = item.author_role ? roleLabel[item.author_role] : null;
  return (
    <article
      id={'comment-' + item.id}
      data-reply={reply}
      className="flex items-start gap-2.5 [&>[data-slot=avatar]]:size-8 [&>[data-slot=avatar]]:shrink-0 data-[reply=true]:mt-3.5 data-[reply=true]:ml-[26px] data-[reply=true]:rounded-r-[10px] data-[reply=true]:border-l-2 data-[reply=true]:border-[#e6d3da] data-[reply=true]:bg-[#faf7f8] data-[reply=true]:p-3"
    >
      <UserAvatar name={item.author.name} />
      <div className="min-w-0 flex-1">
        <div className="flex min-h-5 flex-wrap items-center gap-[7px] text-caption">
          <b className="font-[650]">{item.author.name}</b>
          {role && (
            <span
              data-role={role}
              className="rounded-[5px] bg-muted px-[7px] py-0.5 text-xs leading-4 text-(--pb-text-tertiary) data-[role=리뷰어]:bg-(--pb-review-bg) data-[role=리뷰어]:text-(--pb-review-fg) data-[role=참조자]:bg-(--pb-weekly-bg) data-[role=참조자]:text-(--pb-weekly-fg)"
            >
              {role}
            </span>
          )}
          {orphanReply && (
            <span className="text-xs text-muted-foreground">답글</span>
          )}
          <time
            dateTime={item.edited_at ?? item.created_at}
            className="text-xs text-(--pb-text-disabled)"
          >
            {item.edited_at && '(수정) '}
            {when(item.created_at)}
          </time>
        </div>
        {item.comment_type === 'rejection' && (
          <strong className="mt-2 inline-block text-xs text-[#b15827]">
            반려 사유
          </strong>
        )}
        {editing ? (
          <EditForm
            initial={item.text}
            label={reply ? '답글 수정' : '댓글 수정'}
            onCancel={() => setEditing(false)}
            onSave={async (text) => {
              await updateDocumentCommentV2(item.id, text, session);
              setEditing(false);
              await onChanged();
            }}
          />
        ) : (
          <p
            className={`mt-[5px] mb-0 whitespace-pre-wrap text-base leading-[23px] [overflow-wrap:anywhere] ${item.deleted ? 'text-muted-foreground' : ''}`}
          >
            {item.text}
          </p>
        )}
        {!editing && (canReply || own) && (
          <div className="mt-1.5 flex min-h-[26px] items-center gap-3">
            {canReply && (
              <button
                type="button"
                className={`${textButton} text-[#7a1f2e]`}
                onClick={onReply}
              >
                답글
              </button>
            )}
            {own && (
              <button
                type="button"
                className={`${textButton} text-muted-foreground`}
                onClick={() => setEditing(true)}
              >
                수정
              </button>
            )}
            {own && item.comment_type !== 'rejection' && (
              <button
                type="button"
                className={`${textButton} text-muted-foreground`}
                onClick={() => onDelete(item)}
              >
                삭제
              </button>
            )}
          </div>
        )}
      </div>
    </article>
  );
}

export function DocumentCommentsV2({
  id,
  authorId,
}: {
  id: string;
  authorId: string;
}) {
  const session = useAuthenticatedIdentity()!;
  const client = useQueryClient();
  const fieldId = useId();
  const field = useRef<HTMLTextAreaElement>(null);
  const [text, setText] = useState('');
  const [replyTo, setReplyTo] = useState<DocumentComment | null>(null);
  const [posting, setPosting] = useState(false);
  const [postError, setPostError] = useState('');
  const posting$ = useRef(false);
  const [deleting, setDeleting] = useState<DocumentComment | null>(null);
  const [busy, setBusy] = useState(false);
  const pending = useRef(false);
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');
  const query = useInfiniteQuery({
    queryKey: documentFeedKey(id, 'comments'),
    initialPageParam: null as string | null,
    queryFn: ({ pageParam, signal }) =>
      readDocumentCommentsV2(id, pageParam, signal),
    getNextPageParam: (last) => last.next_cursor ?? undefined,
    retry: false,
  });
  const items = query.data?.pages.flatMap((page) => page.items) ?? [];
  const loaded = new Set(items.map((item) => item.id));
  // 답글은 원댓글 아래에 묶는다. 원댓글이 아직 안 불러와진 답글은 단독으로 보여 준다.
  const roots = items.filter(
    (item) => !item.parent_id || !loaded.has(item.parent_id),
  );
  const repliesOf = (rootId: string) =>
    items.filter((item) => item.parent_id === rootId);
  const isAuthor =
    session.user.role !== 'ADMIN' && session.user.id === authorId;
  const canReplyTo = (item: DocumentComment) =>
    isAuthor &&
    !item.deleted &&
    !item.parent_id &&
    !items.some((reply) => reply.parent_id === item.id && !reply.deleted);
  const canWrite = session.user.role !== 'ADMIN' && !query.isError;
  const changed = async () => {
    await Promise.all([
      client.invalidateQueries({ queryKey: documentFeedKey(id, 'comments') }),
      client.invalidateQueries({ queryKey: notificationKey }),
      client.invalidateQueries({ queryKey: homeKey }),
    ]);
    setMessage('댓글을 반영했어요.');
  };
  const post = async () => {
    if (posting$.current) return;
    const parsed = updateDocumentCommentRequestSchema.safeParse({ text });
    if (!parsed.success) {
      setPostError(parsed.error.issues[0].message);
      field.current?.focus();
      return;
    }
    posting$.current = true;
    setPosting(true);
    setPostError('');
    try {
      await createDocumentCommentV2(
        id,
        replyTo
          ? { text: parsed.data.text, parent_id: replyTo.id }
          : { text: parsed.data.text },
        session,
      );
      setText('');
      setReplyTo(null);
      await changed();
    } catch (error) {
      setPostError(failure(error, '댓글을 저장하지 못했어요.'));
      field.current?.focus();
    } finally {
      posting$.current = false;
      setPosting(false);
    }
  };
  const countLabel =
    !query.isPending && !query.isError && !query.hasNextPage
      ? ` ${roots.length}`
      : '';
  return (
    <section aria-label="댓글" className="grid min-w-0 border-t border-border">
      <header className="flex items-center justify-between gap-3 border-b border-(--pb-border-subtle) pt-5 pb-3">
        <h2 className="m-0 whitespace-nowrap text-base leading-5 font-bold">
          댓글{countLabel}
        </h2>
      </header>
      <p role="status" className="m-0 sr-only">
        {query.isPending ? '불러오는 중…' : message}
      </p>

      <div className="py-4">
        {query.isPending && (
          <p className="m-0 text-sm text-muted-foreground">불러오는 중…</p>
        )}
        {query.isError ? (
          <div role="alert" className="grid justify-items-start gap-2">
            <p className="m-0 text-sm text-destructive">
              {query.error.message}
            </p>
            <Button
              variant="outline"
              size="sm"
              disabled={query.isFetching}
              onClick={() => void query.refetch()}
            >
              다시 불러오기
            </Button>
          </div>
        ) : roots.length ? (
          roots.map((root) => (
            <section
              key={root.id}
              className="mb-[18px] border-b border-[#eeecf0] pb-[18px] last:mb-0 last:border-b-0 last:pb-0"
            >
              <CommentEntry
                item={root}
                reply={false}
                orphanReply={!!root.parent_id}
                canReply={canReplyTo(root)}
                onReply={() => {
                  setReplyTo(root);
                  setPostError('');
                  requestAnimationFrame(() =>
                    field.current?.focus({ preventScroll: true }),
                  );
                }}
                onChanged={changed}
                onDelete={(item) => {
                  setDeleting(item);
                  setError('');
                }}
              />
              {repliesOf(root.id).map((reply) => (
                <CommentEntry
                  key={reply.id}
                  item={reply}
                  reply
                  orphanReply={false}
                  canReply={false}
                  onReply={() => undefined}
                  onChanged={changed}
                  onDelete={(item) => {
                    setDeleting(item);
                    setError('');
                  }}
                />
              ))}
            </section>
          ))
        ) : (
          !query.isPending && (
            <p className="m-0 text-sm text-muted-foreground">
              아직 댓글이 없어요.
            </p>
          )
        )}
        {query.hasNextPage && !query.isError && (
          <button
            type="button"
            className={`${textButton} mt-3 text-muted-foreground`}
            disabled={query.isFetching}
            onClick={() => void query.fetchNextPage()}
          >
            {query.isFetchingNextPage ? '불러오는 중…' : '이전 댓글 더 보기'}
          </button>
        )}
      </div>

      {canWrite && (
        <form
          className="border-t border-(--pb-border-subtle) pt-3.5"
          onSubmit={(event) => {
            event.preventDefault();
            void post();
          }}
        >
          {replyTo && (
            <div className="mb-2 flex items-center justify-between gap-2 text-caption text-muted-foreground">
              <span className="min-w-0 truncate">
                {replyTo.author.name} 님에게 답글
              </span>
              <Button
                type="button"
                variant="ghost"
                size="sm"
                disabled={posting}
                onClick={() => setReplyTo(null)}
              >
                취소
              </Button>
            </div>
          )}
          <div className="rounded-xl border border-border bg-background p-3 focus-within:border-primary focus-within:shadow-[0_0_0_2px_var(--pb-brand-soft)]">
            <label className="sr-only" htmlFor={fieldId}>
              {replyTo ? '답글' : '댓글'}
            </label>
            <textarea
              id={fieldId}
              ref={field}
              maxLength={4000}
              value={text}
              disabled={posting}
              aria-invalid={!!postError}
              aria-describedby={postError ? fieldId + '-error' : undefined}
              placeholder={
                replyTo ? '작성자 답글을 남겨 주세요' : '댓글을 남겨 주세요'
              }
              onChange={(event) => {
                setText(event.target.value);
                setPostError('');
              }}
              onKeyDown={(event) => {
                if (isSubmitKey(event)) {
                  event.preventDefault();
                  if (text.trim()) void post();
                }
              }}
              className="block h-12 min-h-12 w-full resize-y rounded-none border-0 bg-transparent p-0 text-caption leading-5 font-normal shadow-none outline-none placeholder:text-(--pb-text-disabled)"
            />
            <footer className="mt-2 flex flex-wrap items-center justify-between gap-2.5">
              <small className="text-xs leading-[18px] text-(--pb-text-disabled)">
                {text.length} / 4000자
              </small>
              <span className="ml-auto whitespace-nowrap text-xs text-muted-foreground">
                ⌘ / Ctrl + Enter로 등록
              </span>
              <Button
                type="submit"
                variant="outline"
                disabled={posting || !text.trim()}
                className="h-9 min-h-9 rounded-[10px] px-3.5 py-0 text-caption shadow-none"
              >
                {posting ? '등록 중…' : '등록'}
              </Button>
            </footer>
          </div>
          {postError && (
            <p
              id={fieldId + '-error'}
              role="alert"
              className="mb-0 mt-2 text-sm text-destructive"
            >
              {postError}
            </p>
          )}
          {isAuthor && !replyTo && (
            <p className="mb-0 mt-2 text-caption leading-[1.8] text-[#807785]">
              댓글의 ‘답글’을 누르면 댓글마다 작성자 답글 하나를 남길 수 있어요.
            </p>
          )}
        </form>
      )}

      <Dialog
        open={!!deleting}
        onOpenChange={(open) => {
          if (!open && !pending.current) setDeleting(null);
        }}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle>댓글을 삭제할까요?</DialogTitle>
            <DialogDescription>
              삭제한 내용은 되돌릴 수 없어요. 답글이 있으면 삭제된 댓글 표시와
              답글을 남깁니다.
            </DialogDescription>
          </DialogHeader>
          {error && (
            <p role="alert" className="m-0 text-sm text-destructive">
              {error}
            </p>
          )}
          <div className="flex justify-end gap-2">
            <Button
              variant="outline"
              disabled={busy}
              onClick={() => setDeleting(null)}
            >
              취소
            </Button>
            <Button
              disabled={busy}
              onClick={async () => {
                if (!deleting || pending.current) return;
                pending.current = true;
                setBusy(true);
                setError('');
                try {
                  await deleteDocumentCommentV2(deleting.id, session);
                  if (replyTo?.id === deleting.id) setReplyTo(null);
                  setDeleting(null);
                  await changed();
                } catch (error) {
                  setError(failure(error, '삭제하지 못했어요.'));
                } finally {
                  pending.current = false;
                  setBusy(false);
                }
              }}
            >
              {busy ? '삭제 중…' : '삭제'}
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </section>
  );
}
