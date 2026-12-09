'use client';
import { assistantClassNames } from '@/features/assistant/components/assistantStyles';

import { PulsePlaceholder } from '@/components/common/PulsePlaceholder';

import { LoaderCircle } from 'lucide-react';

import { omokTemplates } from '@/features/assistant/utils/omokDrafts';
import { moveGroupFocus } from '@/features/search/utils/discoveryKeyboard';

import type { PreviewOmokState } from '../hooks/usePreviewOmokState';
export function OmokDraftWorkspace(model: PreviewOmokState) {
  const {
    choice,
    setChoice,
    saveError,
    setSaved,
    last,
    busy,
    draft,
    selected,
  } = model;
  return (
    <section
      className={
        assistantClassNames('omokWorkspace') + ' @container/recommendations'
      }
    >
      <div className={assistantClassNames('omokWorkspaceInner')}>
        <h2 className={assistantClassNames('omokRecommendationTitle')}>
          {busy ? (
            <LoaderCircle size={20} className={'animate-spin'} />
          ) : (
            <span className={assistantClassNames('omokMascot')} aria-hidden />
          )}
          {busy
            ? '오목이가 맞는 템플릿을 찾고 있어요'
            : '오목이가 추천한 템플릿'}
        </h2>
        {busy ? (
          <>
            <div
              className={assistantClassNames('omokSkeletonCards')}
              aria-hidden
            >
              <PulsePlaceholder />
              <PulsePlaceholder />
              <PulsePlaceholder />
            </div>
            <div
              className={assistantClassNames('omokSkeletonPaper')}
              aria-hidden
            >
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
              className={
                assistantClassNames('omokRecommendations') +
                ' @max-[550px]/recommendations:grid-cols-1!'
              }
              role="group"
              aria-label="추천 템플릿"
              onKeyDown={moveGroupFocus}
            >
              {omokTemplates.map((item) => (
                <button
                  className={assistantClassNames('omokRecommendation')}
                  type="button"
                  key={item.id}
                  aria-pressed={choice === item.id}
                  onClick={() => {
                    setChoice(item.id);
                    setSaved(false);
                  }}
                >
                  <div>
                    <span
                      className={assistantClassNames(
                        'omokTemplateTag ' + item.id,
                      )}
                    >
                      {item.name}
                    </span>
                    <b>{item.match}% 일치</b>
                  </div>
                  <strong>{item.name}</strong>
                  <p>{item.reason}</p>
                  <span
                    className={assistantClassNames('omokMatchTrack')}
                    aria-hidden
                  >
                    <i style={{ width: item.match + '%' }} />
                  </span>
                </button>
              ))}
            </div>
            <article className={assistantClassNames('omokDocumentPreview')}>
              <div className={assistantClassNames('omokDocumentMeta')}>
                <span
                  className={assistantClassNames('omokTemplateTag ' + choice)}
                >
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
                          <span className={assistantClassNames('omokFilled')}>
                            {line.text}
                          </span>
                        ) : (
                          line.text
                        )}
                      </p>
                    ))
                  ) : (
                    <p className={assistantClassNames('omokUnfilled')}>
                      내용을 입력해 주세요.
                    </p>
                  )}
                </section>
              ))}
            </article>
          </>
        ) : (
          <div className={assistantClassNames('omokGuide')}>
            <p>
              {last.result === 'short'
                ? '이번에 있었던 일을 한두 가지만 더 알려 주세요.'
                : '답을 만들지 못했어요. 채팅에서 다시 시도해 주세요.'}
            </p>
          </div>
        )}
        {saveError && (
          <p className={assistantClassNames('omokSaveError')} role="alert">
            {saveError}
          </p>
        )}
      </div>
    </section>
  );
}
