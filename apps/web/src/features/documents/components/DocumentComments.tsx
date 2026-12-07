'use client';
import { useRef, useState } from 'react';
import { Button } from '@/components/ui/button';
import { UserAvatar } from '@/components/common/UserAvatar';
import { improvementComments } from '@/features/workspace/model/fixtures';
import type { Doc, DocComment } from '@/features/documents/model/useDocument';

export function DocumentComments({
  doc,
  space,
  id,
  reviewer,
  author,
  save,
}: {
  doc: Doc;
  space: string;
  id: string;
  reviewer: string;
  author: string;
  save: (comments: Doc['comments']) => boolean;
}) {
  const [text, setText] = useState('');
  const [replyTo, setReplyTo] = useState('');
  const [error, setError] = useState('');
  const [viewer, setViewer] = useState('리뷰어');
  const input = useRef<HTMLTextAreaElement>(null);
  const list = useRef<HTMLDivElement>(null);
  const sourceSample = space === 'demo' && id === '로딩 시간 최적화 개선 보고';
  const comments: DocComment[] = doc.comments.map((entry, index) => {
    const comment =
      typeof entry === 'string'
        ? (sourceSample
            ? improvementComments.find((c) => c.text === entry)
            : undefined) || {
            id: 'legacy-' + index,
            author: '작성자 미기록',
            role: '',
            text: entry,
          }
        : entry;
    return sourceSample && comment.id === 'sample-author'
      ? { ...comment, replyTo: 'sample-reviewer' }
      : comment;
  });
  if (
    doc.reason &&
    !comments.some((c) => c.kind === 'rejection' && c.text === doc.reason)
  ) {
    comments.push({
      id:
        'rejection-' +
        Array.from(doc.reason).reduce(
          (hash, c) => (hash * 31 + c.charCodeAt(0)) | 0,
          0,
        ),
      author: reviewer,
      role: '리뷰어',
      text: doc.reason,
      kind: 'rejection',
    });
  }
  const actor =
    viewer === '작성자' ? author : viewer === '참조자' ? doc.cc[0] : reviewer;
  const canComment = viewer !== '작성자' && !!actor && actor !== author;
  const roots = comments.filter(
    (c) => !c.replyTo || !comments.some((parent) => parent.id === c.replyTo),
  );
  const selected = roots.find((c) => c.id === replyTo);
  const canReply =
    viewer === '작성자' &&
    !!selected &&
    !comments.some((c) => c.replyTo === selected.id);
  function entry(comment: DocComment, reply = false) {
    return (
      <article
        className="docThreadEntry"
        data-reply={reply}
        id={'comment-' + comment.id}
      >
        <UserAvatar name={comment.author} />
        <div>
          <div className="docCommentMeta">
            <b>{comment.author}</b>
            <span data-role={comment.role}>{comment.role}</span>
            {comment.createdAt && (
              <time dateTime={comment.createdAt}>
                {new Date(comment.createdAt).toLocaleTimeString('ko-KR', {
                  hour: '2-digit',
                  minute: '2-digit',
                })}
              </time>
            )}
          </div>
          {comment.kind === 'rejection' && (
            <strong className="docRejectionLabel">반려 사유</strong>
          )}
          <p>{comment.text}</p>
          {!reply && (
            <div className="docReplyFooter">
              {comments.some((c) => c.replyTo === comment.id) ? (
                <small>작성자 답글 완료</small>
              ) : (
                <button
                  type="button"
                  className="docReplyAction"
                  disabled={viewer !== '작성자'}
                  onClick={() => {
                    setReplyTo(comment.id);
                    setError('');
                    requestAnimationFrame(() =>
                      input.current?.focus({ preventScroll: true }),
                    );
                  }}
                >
                  답글
                </button>
              )}
            </div>
          )}
        </div>
      </article>
    );
  }
  return (
    <aside className="docComments" aria-label="문서 정보와 코멘트">
      <header>
        <h2>코멘트 {roots.length}</h2>
        <label className="docViewerSelect">
          <span>프리뷰</span>
          <select
            aria-label="코멘트 작성 역할"
            value={viewer}
            onChange={(e) => {
              setViewer(e.target.value);
              setReplyTo('');
              setError('');
            }}
          >
            <option>리뷰어</option>
            <option>작성자</option>
            {doc.cc.length > 0 && <option>참조자</option>}
          </select>
        </label>
      </header>
      <div className="docCommentList" ref={list}>
        {roots.length ? (
          roots.map((comment) => (
            <section className="docCommentThread" key={comment.id}>
              {entry(comment)}
              {comments
                .filter((c) => c.replyTo === comment.id)
                .map((reply) => (
                  <div key={reply.id}>{entry(reply, true)}</div>
                ))}
            </section>
          ))
        ) : (
          <p className="docNoComments">아직 코멘트가 없어요.</p>
        )}
        {!!doc.history?.length && (
          <details className="docRejectionHistory">
            <summary>이전 반려 사유 ({doc.history.length})</summary>
            {doc.history.map((note, i) => (
              <p key={i}>{note}</p>
            ))}
          </details>
        )}
      </div>
      <form
        className="docCommentComposer"
        onSubmit={(event) => {
          event.preventDefault();
          if (!text.trim()) return;
          if (replyTo ? !canReply : !canComment) {
            setError(
              replyTo
                ? '작성자만 댓글당 답글 하나를 남길 수 있어요.'
                : '리뷰어와 참조자만 코멘트를 남길 수 있어요.',
            );
            return;
          }
          const next: DocComment = {
            id: crypto.randomUUID(),
            author: actor,
            role: viewer,
            text: text.trim(),
            createdAt: new Date().toISOString(),
            ...(replyTo ? { replyTo } : {}),
          };
          if (!save([...comments, next])) {
            setError(
              '저장하지 못했어요. 입력한 내용은 유지돼요. 다시 시도해 주세요.',
            );
            return;
          }
          setText('');
          setReplyTo('');
          setError('');
          requestAnimationFrame(() => {
            const target = document.getElementById('comment-' + next.id);
            if (list.current && target) {
              const offset =
                target.getBoundingClientRect().top -
                list.current.getBoundingClientRect().top;
              list.current.scrollTop += offset - 40;
            }
          });
        }}
      >
        {selected && (
          <div className="docReplyingTo">
            {selected.author} 님에게 답글
            <Button
              type="button"
              variant="ghost"
              onClick={() => setReplyTo('')}
            >
              취소
            </Button>
          </div>
        )}
        {viewer === '작성자' && !selected ? (
          <p className="docCommentHelp">
            답글을 남길 댓글의 ‘답글’을 눌러 주세요.
            <br />
            댓글마다 작성자 답글 하나를 남길 수 있어요.
          </p>
        ) : (
          <div className="docCommentInput">
            <label className="sr-only" htmlFor="document-comment">
              {selected ? '답글' : '코멘트'}
            </label>
            <textarea
              id="document-comment"
              ref={input}
              value={text}
              onChange={(e) => {
                setText(e.target.value);
                setError('');
              }}
              placeholder={
                selected ? '작성자 답글을 남겨 주세요' : '코멘트를 남겨 주세요'
              }
              disabled={selected ? !canReply : !canComment}
            />
            <footer>
              <small>
                {actor} · {viewer}
              </small>
              <Button
                type="submit"
                variant="outline"
                disabled={!text.trim() || (selected ? !canReply : !canComment)}
              >
                등록
              </Button>
            </footer>
          </div>
        )}
        {error && (
          <p role="alert" className="docViewError">
            {error}
          </p>
        )}
      </form>
    </aside>
  );
}
