'use client';
import { useProduct } from '@/features/workspace/model/ProductProvider';
import { ServicePending } from '@/features/workspace/components/ServicePending';
import { Button } from '@/components/ui/button';
import { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  ArrowRight,
  ArrowUp,
  Check,
  ChevronLeft,
  LoaderCircle,
} from 'lucide-react';
import { save } from '@/features/workspace/model/fixtures';
import { createDocument } from '@/features/documents/model/useDocument';
import { Workspace } from '@/features/workspace/components/UI';
import {
  documentContent,
  legacyBlocks,
} from '@/features/editor/model/editorContent';
import {
  exampleRequest,
  mapOmokDraft,
  omokTemplates,
  type OmokTemplate,
} from '@/features/assistant/model/omokDrafts';
import '@/styles/omok.css';
import { moveGroupFocus } from '@/features/search/model/discoveryKeyboard';
type Turn = { text: string; result: 'pending' | 'done' | 'short' | 'error' };
function PreviewOmok({
  base,
  space,
  loading = false,
}: {
  base: string;
  space: string;
  loading?: boolean;
}) {
  const [text, setText] = useState('');
  const [turns, setTurns] = useState<Turn[]>([
    { text: exampleRequest, result: loading ? 'pending' : 'done' },
  ]);
  const [step, setStep] = useState(loading ? 1 : 3);
  const [choice, setChoice] = useState<OmokTemplate>('weekly-report');
  const [saveError, setSaveError] = useState('');
  const [saved, setSaved] = useState(false);
  const draftId = useRef<string | null>(null);
  const input = useRef<HTMLTextAreaElement>(null);
  const router = useRouter();
  const last = turns.at(-1)!;
  const busy = last.result === 'pending';
  const draft = mapOmokDraft(choice, last.text);
  const selected = omokTemplates.find((item) => item.id === choice)!;
  useEffect(() => {
    if (!busy) return;
    const timers = [
      window.setTimeout(() => setStep(1), 500),
      window.setTimeout(() => setStep(2), 1200),
      window.setTimeout(() => {
        const result = !navigator.onLine
          ? 'error'
          : last.text.trim().length < 12
            ? 'short'
            : 'done';
        setTurns((current) =>
          current.map((turn, index) =>
            index === current.length - 1 ? { ...turn, result } : turn,
          ),
        );
        setStep(3);
        setChoice('weekly-report');
      }, 2100),
    ];
    return () => timers.forEach(window.clearTimeout);
  }, [busy, last.text]);
  function send(value: string) {
    if (!value.trim() || busy) return;
    setTurns((current) => [
      ...current,
      { text: value.trim(), result: 'pending' },
    ]);
    setText('');
    setStep(0);
    setSaved(false);
    setSaveError('');
    draftId.current = null;
  }
  function persist() {
    if (last.result !== 'done') return null;
    const id = draftId.current ?? crypto.randomUUID();
    if (
      !save(space + '/docs/' + id, {
        ...createDocument(space, id),
        title: draft.title,
        ...documentContent(legacyBlocks(draft.body)),
        templateId: choice,
      })
    ) {
      setSaveError(
        '초안을 저장하지 못했어요. 입력한 내용은 유지돼요. 다시 시도해 주세요.',
      );
      return null;
    }
    draftId.current = id;
    setSaveError('');
    setSaved(true);
    window.dispatchEvent(new Event('pb-storage'));
    return id;
  }
  function startDocument() {
    const id = persist();
    if (id) router.push(base + '/docs/' + id + '/edit');
  }
  return (
    <Workspace title="오목이" space={space}>
      <div className="omokHeader">
        <Link
          className="omokBack"
          href={base + '/board'}
          aria-label="보드로 돌아가기"
        >
          <ChevronLeft size={18} />
        </Link>
        <div className="omokBreadcrumb">
          <span>보드</span>
          <span>/</span>
          <strong>오목이와 작성</strong>
        </div>
        <span className="omokDraftBadge">작성 중</span>
        <div className="omokHeaderActions">
          <small role="status">
            {busy
              ? '오목이가 작업하는 중'
              : saved
                ? '방금 저장됨'
                : '미리보기 준비됨'}
          </small>
          <Button
            variant="outline"
            disabled={last.result !== 'done'}
            onClick={persist}
          >
            저장
          </Button>
          <Button disabled={last.result !== 'done'} onClick={startDocument}>
            이 문서로 시작
            <ArrowRight size={15} />
          </Button>
        </div>
      </div>
      <div className="omokLayout">
        <section className="omokWorkspace">
          <div className="omokWorkspaceInner">
            <h2 className="omokRecommendationTitle">
              {busy ? (
                <LoaderCircle size={20} className="animate-spin" />
              ) : (
                <span className="omokMascot" aria-hidden />
              )}
              {busy
                ? '오목이가 맞는 템플릿을 찾고 있어요'
                : '오목이가 추천한 템플릿'}
            </h2>
            {busy ? (
              <>
                <div className="omokSkeletonCards" aria-hidden>
                  <i />
                  <i />
                  <i />
                </div>
                <div className="omokSkeletonPaper" aria-hidden>
                  <i />
                  <i />
                  <i />
                  <i />
                  <i />
                  <i />
                  <i />
                </div>
              </>
            ) : last.result === 'done' ? (
              <>
                <div
                  className="omokRecommendations"
                  role="group"
                  aria-label="추천 템플릿"
                  onKeyDown={moveGroupFocus}
                >
                  {omokTemplates.map((item) => (
                    <button
                      className="omokRecommendation"
                      type="button"
                      key={item.id}
                      aria-pressed={choice === item.id}
                      onClick={() => {
                        setChoice(item.id);
                        setSaved(false);
                      }}
                    >
                      <div>
                        <span className={'omokTemplateTag ' + item.id}>
                          {item.name}
                        </span>
                        <b>{item.match}% 일치</b>
                      </div>
                      <strong>{item.name}</strong>
                      <p>{item.reason}</p>
                      <span className="omokMatchTrack" aria-hidden>
                        <i style={{ width: item.match + '%' }} />
                      </span>
                    </button>
                  ))}
                </div>
                <article className="omokDocumentPreview">
                  <div className="omokDocumentMeta">
                    <span className={'omokTemplateTag ' + choice}>
                      {selected.name} 템플릿
                    </span>
                    <small>
                      <i aria-hidden />
                      요청에서 가져와 채운 내용{' '}
                      {
                        draft.sections
                          .flatMap((section) => section.lines)
                          .filter((line) => line.filled).length
                      }
                      곳
                    </small>
                  </div>
                  <h2>{draft.title}</h2>
                  {draft.sections.map((section) => (
                    <section key={section.heading}>
                      <h3>{section.heading}</h3>
                      {section.lines.length ? (
                        section.lines.map((line, index) => (
                          <p key={index}>
                            {line.filled ? (
                              <span className="omokFilled">{line.text}</span>
                            ) : (
                              line.text
                            )}
                          </p>
                        ))
                      ) : (
                        <p className="omokUnfilled">내용을 입력해 주세요.</p>
                      )}
                    </section>
                  ))}
                </article>
              </>
            ) : (
              <div className="omokGuide">
                <p>
                  {last.result === 'short'
                    ? '이번에 있었던 일을 한두 가지만 더 알려 주세요.'
                    : '답을 만들지 못했어요. 채팅에서 다시 시도해 주세요.'}
                </p>
              </div>
            )}
            {saveError && (
              <p className="omokSaveError" role="alert">
                {saveError}
              </p>
            )}
          </div>
        </section>
        <aside className="omokChat">
          <header className="omokChatHeader">
            <span className="omokMascot" aria-hidden />
            <div>
              <h2>오목이</h2>
              <p>쓸 내용을 편하게 던져 주세요</p>
            </div>
          </header>
          <div className="omokConversation" aria-label="오목이 대화">
            {turns.map((turn, index) => {
              const current = index === turns.length - 1;
              const stage = current && turn.result === 'pending' ? step : 3;
              return (
                <div key={index}>
                  <p className="omokUserMessage">{turn.text}</p>
                  <div className="omokAssistantMessage">
                    <span className="omokMascot" aria-hidden />
                    <div
                      className="omokAssistantResponse"
                      role={current ? 'status' : undefined}
                      aria-live={current ? 'polite' : undefined}
                    >
                      {turn.result === 'short' ? (
                        <p>
                          내용이 조금 부족해요. 이번에 있었던 일을 한두 가지만
                          더 알려 주세요.
                        </p>
                      ) : turn.result === 'error' ? (
                        <>
                          <p>
                            지금은 답을 만들지 못했어요. 잠시 뒤에 다시 시도해
                            주세요.
                          </p>
                          <Button
                            variant="outline"
                            onClick={() => {
                              setStep(0);
                              setTurns((previous) =>
                                previous.map((item, i) =>
                                  i === index
                                    ? { ...item, result: 'pending' }
                                    : item,
                                ),
                              );
                            }}
                          >
                            다시 시도
                          </Button>
                        </>
                      ) : (
                        <>
                          <div
                            className={
                              'omokProgressLine ' + (stage > 0 ? 'done' : '')
                            }
                          >
                            {stage > 0 ? (
                              <Check size={20} />
                            ) : (
                              <LoaderCircle
                                size={20}
                                className="animate-spin"
                              />
                            )}
                            요청 내용을 읽었어요
                          </div>
                          {stage >= 1 && (
                            <div
                              className={
                                'omokProgressLine ' + (stage > 1 ? 'done' : '')
                              }
                            >
                              {stage > 1 ? (
                                <Check size={20} />
                              ) : (
                                <LoaderCircle
                                  size={20}
                                  className="animate-spin"
                                />
                              )}
                              {stage > 1
                                ? '템플릿을 찾았어요 · 주간 보고 96% 일치'
                                : '템플릿을 찾는 중…'}
                            </div>
                          )}
                          {stage >= 2 && (
                            <div
                              className={
                                'omokProgressLine ' + (stage > 2 ? 'done' : '')
                              }
                            >
                              {stage > 2 ? (
                                <Check size={20} />
                              ) : (
                                <LoaderCircle
                                  size={20}
                                  className="animate-spin"
                                />
                              )}
                              {stage > 2
                                ? '내용을 항목별로 매핑했어요'
                                : '내용을 항목별로 채우는 중…'}
                            </div>
                          )}
                          {stage === 3 && (
                            <>
                              <hr />
                              <p>
                                {turn.text === exampleRequest
                                  ? '왼쪽에서 확인해 보세요. 연하게 칠해진 곳이 말씀해 주신 내용을 옮긴 부분이에요. 고치고 싶은 곳이 있으면 말해 주세요.'
                                  : '말씀해 주신 내용으로 채울 수 있는 곳만 채웠어요. 비어 있는 항목은 직접 적어 주세요.'}
                              </p>
                            </>
                          )}
                        </>
                      )}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
          <form
            className="omokComposer"
            onSubmit={(event) => {
              event.preventDefault();
              send(text);
            }}
          >
            <div className="omokComposerBox">
              <textarea
                ref={input}
                aria-label="오목이에게 메시지"
                placeholder="어떤 내용의 문서를 쓸지 생각나는 대로 마음껏 적어 주세요"
                disabled={busy}
                value={text}
                onChange={(e) => setText(e.target.value)}
                onKeyDown={(event) => {
                  if (
                    event.key === 'Enter' &&
                    !event.shiftKey &&
                    !event.nativeEvent.isComposing
                  ) {
                    event.preventDefault();
                    send(text);
                  }
                }}
              />
              <div className="omokComposerFooter">
                <small>Shift + Enter로 줄을 바꿔요</small>
                <Button
                  type="submit"
                  aria-label="전송"
                  disabled={busy || !text.trim()}
                >
                  <ArrowUp size={17} />
                </Button>
              </div>
            </div>
            {last.result === 'short' && (
              <div className="omokSuggestions">
                {['주간 보고 쓰기', '성과 보고 쓰기', '개선 보고 쓰기'].map(
                  (value) => (
                    <button
                      type="button"
                      key={value}
                      onClick={() => send(value)}
                    >
                      {value}
                    </button>
                  ),
                )}
              </div>
            )}
          </form>
        </aside>
      </div>
    </Workspace>
  );
}

export function Omok(props: React.ComponentProps<typeof PreviewOmok>) {
  return useProduct() ? (
    <ServicePending title="오목이 AI 작성" space={props.space}>
      문서 생성 서비스가 연결되면 사용할 수 있어요. 지금은 템플릿을 골라 실제
      문서를 작성할 수 있어요.
    </ServicePending>
  ) : (
    <PreviewOmok {...props} />
  );
}
