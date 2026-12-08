'use client';
import { assistantClassNames } from "@/features/assistant/components/assistantStyles";

import { Button } from '@/components/ui';

import { ArrowUp, Check, LoaderCircle } from 'lucide-react';

import { exampleRequest } from '@/features/assistant/utils/omokDrafts';

import type { PreviewOmokState } from '../hooks/usePreviewOmokState';
export function PreviewOmokOmokChat(model: PreviewOmokState) {
 const { text, setText, turns, setTurns, step, setStep, input, last, busy, send } = model;
 return (
<aside className={assistantClassNames("omokChat")}>
          <header className={assistantClassNames("omokChatHeader")}>
            <span className={assistantClassNames("omokMascot")} aria-hidden />
            <div>
              <h2>오목이</h2>
              <p>쓸 내용을 편하게 던져 주세요</p>
            </div>
          </header>
          <div className={assistantClassNames("omokConversation")} aria-label="오목이 대화">
            {turns.map((turn, index) => {
              const current = index === turns.length - 1;
              const stage = current && turn.result === 'pending' ? step : 3;
              return (
                <div key={index}>
                  <p className={assistantClassNames("omokUserMessage")}>{turn.text}</p>
                  <div className={assistantClassNames("omokAssistantMessage")}>
                    <span className={assistantClassNames("omokMascot")} aria-hidden />
                    <div
                      className={assistantClassNames("omokAssistantResponse")}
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
                            className={assistantClassNames('omokProgressLine ' + (stage > 0 ? 'done' : ''))}
                          >
                            {stage > 0 ? (
                              <Check size={20} />
                            ) : (
                              <LoaderCircle
                                size={20}
                                className={assistantClassNames("animate-spin")}
                              />
                            )}
                            요청 내용을 읽었어요
                          </div>
                          {stage >= 1 && (
                            <div
                              className={assistantClassNames('omokProgressLine ' + (stage > 1 ? 'done' : ''))}
                            >
                              {stage > 1 ? (
                                <Check size={20} />
                              ) : (
                                <LoaderCircle
                                  size={20}
                                  className={assistantClassNames("animate-spin")}
                                />
                              )}
                              {stage > 1
                                ? '템플릿을 찾았어요 · 주간 보고 96% 일치'
                                : '템플릿을 찾는 중…'}
                            </div>
                          )}
                          {stage >= 2 && (
                            <div
                              className={assistantClassNames('omokProgressLine ' + (stage > 2 ? 'done' : ''))}
                            >
                              {stage > 2 ? (
                                <Check size={20} />
                              ) : (
                                <LoaderCircle
                                  size={20}
                                  className={assistantClassNames("animate-spin")}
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
            className={assistantClassNames("omokComposer")}
            onSubmit={(event) => {
              event.preventDefault();
              send(text);
            }}
          >
            <div className={assistantClassNames("omokComposerBox")}>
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
              <div className={assistantClassNames("omokComposerFooter")}>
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
              <div className={assistantClassNames("omokSuggestions")}>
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
 );
}
