'use client';

import { DocumentError } from './DocumentReadLayout';
import { Button } from '@/components/ui';
import { useDocumentComments } from '../hooks/useDocumentComments';
import { DocumentCommentEntry } from './DocumentCommentEntry';
export function DocumentComments(
  props: Parameters<typeof useDocumentComments>[0],
) {
  const state = useDocumentComments(props);
  const {
    doc,
    text,
    setText,
    setReplyTo,
    error,
    setError,
    viewer,
    setViewer,
    input,
    list,
    comments,
    actor,
    canComment,
    roots,
    selected,
    canReply,
  } = state;
  return (
    <aside
      className="flex flex-col min-w-0 h-[calc(100dvh-108px)] min-h-[360px] p-0 border-l border-(--pb-border-subtle) bg-background sticky top-0 self-start @max-[1000px]/workspace:static @max-[1000px]/workspace:h-[520px] @max-[1000px]/workspace:min-h-[400px] @max-[1000px]/workspace:border-l-0 @max-[1000px]/workspace:border-t @min-[1000px]/workspace:static @min-[1000px]/workspace:h-full @min-[1000px]/workspace:min-h-0 @min-[1000px]/workspace:overflow-hidden @min-[1000px]/workspace:self-stretch [&>header]:flex [&>header]:shrink-0 [&>header]:items-center [&>header]:justify-between [&>header]:gap-3 [&>header]:py-5 [&>header]:px-[22px] [&>header]:h-[58px] [&>header]:border-b [&>header]:border-(--pb-border-subtle) [&>header_h2]:text-base [&>header_h2]:leading-5 [&>header_h2]:font-bold [&>header_h2]:m-0 [&>header_h2]:whitespace-nowrap @max-[700px]/workspace:[&>header]:py-[18px] @max-[700px]/workspace:[&>header]:px-4"
      aria-label="문서 정보와 코멘트"
    >
      <header>
        <h2>코멘트 {roots.length}</h2>
        {!props.currentViewer && (
          <label className="flex gap-1.5 items-center text-xs text-[#8c8592] [&_select]:min-h-[30px] [&_select]:py-1 [&_select]:pr-5 [&_select]:pl-2 [&_select]:border [&_select]:border-[#e9e5ec] [&_select]:rounded-[7px] [&_select]:bg-white [&_select]:text-[#56505d] [&_select]:text-xs">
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
        )}
      </header>
      <div
        className="py-5 pr-[22px] pl-[21px] flex-1 min-h-0 overflow-auto overscroll-contain @max-[700px]/workspace:py-[18px] @max-[700px]/workspace:px-4"
        ref={list}
      >
        {roots.length ? (
          roots.map((comment) => (
            <section
              className="pb-[18px] mb-[18px] border-b border-[#eeecf0] last:border-b-0"
              key={comment.id}
            >
              <DocumentCommentEntry state={state} comment={comment} />
              {comments
                .filter((c) => c.replyTo === comment.id)
                .map((reply) => (
                  <div key={reply.id}>
                    <DocumentCommentEntry state={state} comment={reply} reply />
                  </div>
                ))}
            </section>
          ))
        ) : (
          <p className="text-sm text-muted-foreground">아직 코멘트가 없어요.</p>
        )}
        {!!doc.history?.length && (
          <details className="mt-7 p-4 bg-muted rounded-[10px] text-secondary-foreground text-sm [&_p]:whitespace-pre-wrap [&_p]:[overflow-wrap:anywhere] [&_p]:mt-2 [&_p]:mb-0 [&_summary]:cursor-pointer [&_summary]:font-semibold">
            <summary>이전 반려 사유 ({doc.history.length})</summary>
            {doc.history.map((note, i) => (
              <p key={i}>{note}</p>
            ))}
          </details>
        )}
      </div>
      {!props.currentViewer?.readOnly && (
        <form
          className="shrink-0 pt-3.5 px-[22px] pb-5 border-t border-(--pb-border-subtle) @max-[700px]/workspace:px-4 @max-[700px]/workspace:pb-[18px]"
          onSubmit={state.submit}
        >
          {selected && (
            <div className="flex items-center justify-between gap-2 text-caption text-muted-foreground mb-2 [&_button]:text-caption">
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
            <p className="text-caption text-[#807785] leading-[1.8]">
              답글을 남길 댓글의 ‘답글’을 눌러 주세요.
              <br />
              댓글마다 작성자 답글 하나를 남길 수 있어요.
            </p>
          ) : (
            <div className="border border-border rounded-xl p-3 focus-within:border-primary focus-within:shadow-[0_0_0_2px_var(--pb-brand-soft)] [&_textarea]:block [&_textarea]:text-caption [&_textarea]:leading-5 [&_textarea]:min-h-12 [&_textarea]:h-12 [&_textarea]:border-0 [&_textarea]:shadow-none [&_textarea]:outline-none [&_textarea]:p-0 [&_textarea]:resize-y [&_textarea]:rounded-none [&_textarea]:font-normal [&_textarea::placeholder]:text-(--pb-text-disabled) [&_footer]:flex [&_footer]:items-center [&_footer]:gap-2.5 [&_footer]:justify-between [&_footer]:mt-2 [&_footer_small]:text-xs [&_footer_small]:leading-[18px] [&_footer_small]:text-(--pb-text-disabled) [&_footer_button]:text-caption [&_footer_button]:h-9 [&_footer_button]:min-h-9 [&_footer_button]:py-0 [&_footer_button]:px-3.5 [&_footer_button]:rounded-[10px] [&_footer_button]:shadow-none @max-[700px]/workspace:[&_footer]:flex-wrap @max-[700px]/workspace:[&_footer_button]:ml-auto">
              <label className="sr-only" htmlFor="document-comment">
                {selected ? '답글' : '코멘트'}
              </label>
              <textarea
                id="document-comment"
                onKeyDown={(event) => {
                  if (
                    event.key === 'Enter' &&
                    (event.metaKey || event.ctrlKey) &&
                    !event.nativeEvent.isComposing
                  ) {
                    event.preventDefault();
                    if (text.trim() && (selected ? canReply : canComment))
                      event.currentTarget.form?.requestSubmit();
                  }
                }}
                ref={input}
                value={text}
                onChange={(e) => {
                  setText(e.target.value);
                  setError('');
                }}
                placeholder={
                  selected
                    ? '작성자 답글을 남겨 주세요'
                    : '코멘트를 남겨 주세요'
                }
                disabled={selected ? !canReply : !canComment}
              />
              <footer>
                <small>
                  {actor} · {viewer}
                </small>
                <span className="ml-auto whitespace-nowrap text-xs text-muted-foreground">
                  ⌘ / Ctrl + Enter로 등록
                </span>
                <Button
                  type="submit"
                  variant="outline"
                  disabled={
                    !text.trim() || (selected ? !canReply : !canComment)
                  }
                >
                  등록
                </Button>
              </footer>
            </div>
          )}
          {error && <DocumentError role="alert">{error}</DocumentError>}
        </form>
      )}
    </aside>
  );
}
