'use client';
import { homeKey } from '@/features/home/api/home-v2';
import { useId, useRef, useState } from 'react';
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
import { useAuthenticatedIdentity } from '@/features/auth/components/WorkspaceAuth';
import {
  documentFeedKey,
  notificationKey,
  readDocumentCommentsV2,
  createDocumentCommentV2,
  updateDocumentCommentV2,
  deleteDocumentCommentV2,
} from '../api/feeds-v2';
function CommentForm({
  label,
  initial = '',
  submit,
  onCancel,
  onSubmit,
}: {
  label: string;
  initial?: string;
  submit: string;
  onCancel?: () => void;
  onSubmit: (text: string) => Promise<void>;
}) {
  const fieldId = useId();
  const [text, setText] = useState(initial);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const pending = useRef(false);
  const field = useRef<HTMLTextAreaElement>(null);
  return (
    <form
      className="grid gap-2"
      onSubmit={async (event) => {
        event.preventDefault();
        if (pending.current) return;
        const parsed = updateDocumentCommentRequestSchema.safeParse({ text });
        if (!parsed.success) {
          setError(parsed.error.issues[0].message);
          field.current?.focus();
          return;
        }
        pending.current = true;
        setBusy(true);
        setError('');
        try {
          await onSubmit(parsed.data.text);
          setText('');
        } catch (error) {
          setError(
            error instanceof Error
              ? error.message
              : '댓글을 저장하지 못했어요.',
          );
          field.current?.focus();
        } finally {
          pending.current = false;
          setBusy(false);
        }
      }}
    >
      <label htmlFor={fieldId} className="text-sm">
        {label}
      </label>
      <textarea
        id={fieldId}
        ref={field}
        rows={3}
        maxLength={4000}
        value={text}
        disabled={busy}
        aria-invalid={!!error}
        aria-describedby={error ? fieldId + '-error' : undefined}
        onChange={(event) => setText(event.target.value)}
        className="w-full resize-y rounded-xl border border-input bg-background p-3 focus-visible:outline-2 focus-visible:outline-ring"
      />
      <span className="text-xs text-muted-foreground">
        {text.length} / 4000자
      </span>
      {error && (
        <p
          id={fieldId + '-error'}
          role="alert"
          className="text-sm text-destructive"
        >
          {error}
        </p>
      )}
      <div className="flex justify-end gap-2">
        {onCancel && (
          <Button
            type="button"
            variant="outline"
            disabled={busy}
            onClick={onCancel}
          >
            취소
          </Button>
        )}
        <Button type="submit" disabled={busy}>
          {busy ? '저장 중…' : submit}
        </Button>
      </div>
    </form>
  );
}
function CommentItem({
  item,
  canReply,
  replyParent,
  onChange,
  onDelete,
}: {
  item: DocumentComment;
  canReply: boolean;
  replyParent?: DocumentComment;
  onChange: () => Promise<void>;
  onDelete: (comment: DocumentComment) => void;
}) {
  const session = useAuthenticatedIdentity()!;
  const [mode, setMode] = useState<'edit' | 'reply' | null>(null);
  const own =
    session.user.role !== 'ADMIN' &&
    session.user.id === item.author.id &&
    !item.deleted;
  const roles = { author: '작성자', reviewer: '리뷰어', cc: '참조자' };
  return (
    <li
      id={'comment-' + item.id}
      className="grid min-w-0 gap-3 rounded-xl border border-border p-4"
    >
      <div className="flex flex-wrap items-center gap-2 text-sm">
        <b>{item.author.name}</b>
        {item.author_role && (
          <span className="text-xs text-muted-foreground">
            {roles[item.author_role]}
          </span>
        )}
        {item.comment_type === 'rejection' && (
          <span className="rounded-full bg-amber-50 px-2 py-1 text-xs text-amber-800">
            반려 사유
          </span>
        )}
        {item.parent_id && (
          <span className="text-xs text-muted-foreground">답글</span>
        )}
      </div>
      {item.parent_id && replyParent && (
        <a
          href={'#comment-' + replyParent.id}
          className="truncate text-xs text-muted-foreground underline"
        >
          원댓글: {replyParent.text}
        </a>
      )}
      {mode === 'edit' ? (
        <CommentForm
          label="댓글 수정 내용"
          initial={item.text}
          submit="수정 저장"
          onCancel={() => setMode(null)}
          onSubmit={async (text) => {
            await updateDocumentCommentV2(item.id, text, session);
            setMode(null);
            await onChange();
          }}
        />
      ) : (
        <p className="whitespace-pre-wrap break-words text-sm [overflow-wrap:anywhere]">
          {item.text}
        </p>
      )}
      <p className="text-xs text-muted-foreground">
        <time dateTime={item.created_at}>
          {new Date(item.created_at).toLocaleString('ko-KR', {
            timeZone: 'Asia/Seoul',
          })}
        </time>
        {item.edited_at ? ' · 수정됨' : ''}
      </p>
      {!mode && (
        <div className="flex flex-wrap gap-2">
          {own && (
            <Button variant="ghost" size="sm" onClick={() => setMode('edit')}>
              수정
            </Button>
          )}
          {own && item.comment_type !== 'rejection' && (
            <Button variant="ghost" size="sm" onClick={() => onDelete(item)}>
              삭제
            </Button>
          )}
          {canReply && !item.deleted && !item.parent_id && (
            <Button
              variant="outline"
              size="sm"
              onClick={() => setMode('reply')}
            >
              답글 작성
            </Button>
          )}
        </div>
      )}
      {mode === 'reply' && (
        <CommentForm
          label="답글 내용"
          submit="답글 등록"
          onCancel={() => setMode(null)}
          onSubmit={async (text) => {
            await createDocumentCommentV2(
              item.document_id,
              { text, parent_id: item.id },
              session,
            );
            setMode(null);
            await onChange();
          }}
        />
      )}
    </li>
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
  const changed = async () => {
    await Promise.all([
      client.invalidateQueries({ queryKey: documentFeedKey(id, 'comments') }),
      client.invalidateQueries({ queryKey: notificationKey }),
      client.invalidateQueries({ queryKey: homeKey }),
    ]);
    setMessage('댓글을 반영했어요.');
  };
  return (
    <section
      aria-label="댓글"
      className="grid min-w-0 gap-3 border-t border-border pt-5"
    >
      <h2 className="text-base font-semibold">댓글</h2>
      <p className="text-xs text-muted-foreground">
        최근 댓글부터 표시합니다. 문서 작성자만 댓글당 답글 하나를 남길 수
        있어요.
      </p>
      {session.user.role !== 'ADMIN' && !query.isError && (
        <CommentForm
          label="새 댓글"
          submit="댓글 등록"
          onSubmit={async (text) => {
            await createDocumentCommentV2(id, { text }, session);
            await changed();
          }}
        />
      )}
      <p role="status" className="text-sm text-muted-foreground empty:hidden">
        {query.isPending ? '불러오는 중…' : message}
      </p>
      {query.isError ? (
        <div role="alert">
          <p className="text-sm text-destructive">{query.error.message}</p>
          <Button
            variant="outline"
            disabled={query.isFetching}
            onClick={() => void query.refetch()}
          >
            다시 불러오기
          </Button>
        </div>
      ) : (
        <>
          <ul className="grid gap-3">
            {items.map((item) => (
              <CommentItem
                key={item.id}
                item={item}
                replyParent={items.find(
                  (parent) => parent.id === item.parent_id,
                )}
                canReply={
                  session.user.role !== 'ADMIN' &&
                  session.user.id === authorId &&
                  !items.some(
                    (reply) => reply.parent_id === item.id && !reply.deleted,
                  )
                }
                onChange={changed}
                onDelete={(item) => {
                  setDeleting(item);
                  setError('');
                }}
              />
            ))}
          </ul>
          {!query.isPending && !items.length && (
            <p className="text-sm text-muted-foreground">아직 댓글이 없어요.</p>
          )}
        </>
      )}
      {query.hasNextPage && !query.isError && (
        <Button
          variant="outline"
          disabled={query.isFetching}
          onClick={() => void query.fetchNextPage()}
        >
          더 보기
        </Button>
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
            <p role="alert" className="text-sm text-destructive">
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
                  setDeleting(null);
                  await changed();
                } catch (error) {
                  setError(
                    error instanceof Error
                      ? error.message
                      : '삭제하지 못했어요.',
                  );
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
