'use client';
import { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { ArrowRight, Check, LoaderCircle, X } from 'lucide-react';
import { MarketingShell } from '@/features/marketing/components/MarketingShell';
import { WorkspaceDialog } from '@/features/workspace/components/WorkspaceDialog';
import { Button } from '@/components/ui/button';
import '@/styles/contact.css';

export function Contact({
  initialKind = '사용 방법',
}: {
  initialKind?: string;
}) {
  const [kind, setKind] = useState(initialKind);
  const [state, setState] = useState<'editing' | 'sending' | 'done'>('editing');
  const [file, setFile] = useState<File | null>(null);
  const [fileError, setFileError] = useState('');
  const [drag, setDrag] = useState(false);
  const [guide, setGuide] = useState(false);
  const input = useRef<HTMLInputElement>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  useEffect(
    () => () => {
      if (timer.current) clearTimeout(timer.current);
    },
    [],
  );
  function chooseFile(next?: File) {
    setDrag(false);
    if (!next) return;
    const error = !['image/png', 'image/jpeg'].includes(next.type)
      ? 'PNG 또는 JPG 이미지를 선택해 주세요.'
      : next.size > 10 * 1024 * 1024
        ? '10MB 이하 이미지를 선택해 주세요.'
        : '';
    setFileError(error);
    if (!error) setFile(next);
  }
  return (
    <MarketingShell>
      <div className="pb-contact-page">
        <section>
          <h1>문의하기</h1>
          <p>
            사용하다 막히거나 오류를 발견했다면 알려 주세요. 평일 10:00–18:00에
            확인하고, 보통 하루 안에 답장해요.
          </p>
          <aside>
            <p>
              <b>이메일</b> · support@papers.example
            </p>
            <p>
              <b>응답 시간</b> · 평일 10:00–18:00
            </p>
          </aside>
          <button className="contactGuide" onClick={() => setGuide(true)}>
            먼저 사용 가이드에서 찾아보기 <ArrowRight size={15} />
          </button>
        </section>
        <form
          method="post"
          onSubmit={(event) => {
            event.preventDefault();
            if (state !== 'editing' || fileError) return;
            const message = event.currentTarget.elements.namedItem(
              'message',
            ) as HTMLTextAreaElement;
            if (!message.value.trim()) {
              message.setCustomValidity('내용을 입력해 주세요.');
              message.reportValidity();
              return;
            }
            setState('sending');
            timer.current = setTimeout(() => setState('done'), 700);
          }}
        >
          {state === 'done' ? (
            <div className="contactDone" role="status">
              <Check size={32} />
              <h2>문의 내용을 확인했어요</h2>
              <p>화면 미리보기에서는 실제로 전송되지 않아요.</p>
              <Button
                type="button"
                variant="outline"
                onClick={() => {
                  setState('editing');
                  setFile(null);
                }}
              >
                새 문의 작성
              </Button>
            </div>
          ) : (
            <fieldset
              disabled={state === 'sending'}
              className="contactFormFields"
            >
              <fieldset className="contactTypeChoices">
                <legend>문의 유형</legend>
                {[
                  '사용 방법',
                  '오류 신고',
                  '계정 · 권한',
                  '기능 제안',
                  '기타',
                ].map((value) => (
                  <button
                    type="button"
                    aria-pressed={kind === value}
                    onClick={() => setKind(value)}
                    key={value}
                  >
                    {value}
                  </button>
                ))}
              </fieldset>
              <label>
                답장 받을 이메일
                <input
                  name="email"
                  type="email"
                  required
                  placeholder="name@company.com"
                  autoComplete="email"
                />
              </label>
              <label>
                제목
                <input
                  name="subject"
                  required
                  pattern=".*\S.*"
                  placeholder="한 줄로 요약해 주세요"
                />
              </label>
              <label>
                내용
                <textarea
                  name="message"
                  required
                  placeholder="어떤 화면에서 무엇을 하려다 막혔는지 적어 주세요"
                  onChange={(event) =>
                    event.currentTarget.setCustomValidity('')
                  }
                />
              </label>
              <div
                className="contactAttachment"
                data-dragging={drag}
                onDragOver={(event) => {
                  event.preventDefault();
                  setDrag(true);
                }}
                onDragLeave={() => setDrag(false)}
                onDrop={(event) => {
                  event.preventDefault();
                  if (state === 'editing')
                    chooseFile(event.dataTransfer.files[0]);
                }}
              >
                <input
                  ref={input}
                  type="file"
                  accept="image/png,image/jpeg"
                  className="sr-only"
                  tabIndex={-1}
                  aria-label="스크린샷 첨부"
                  onChange={(event) => {
                    chooseFile(event.target.files?.[0]);
                    event.target.value = '';
                  }}
                />
                <button
                  type="button"
                  onClick={() => input.current?.click()}
                  aria-describedby={fileError ? 'attachment-error' : undefined}
                >
                  {file ? file.name : '스크린샷 첨부 (PNG · JPG, 최대 10MB)'}
                </button>
                {(file || fileError) && (
                  <button
                    type="button"
                    aria-label="첨부 삭제"
                    onClick={() => {
                      setFile(null);
                      setFileError('');
                    }}
                  >
                    <X size={16} />
                  </button>
                )}
              </div>
              {fileError && (
                <p id="attachment-error" role="alert">
                  {fileError}
                </p>
              )}
              <label className="contactAgreement">
                <input
                  name="agreement"
                  type="checkbox"
                  required
                  defaultChecked
                />
                <span>
                  문의 처리를 위한{' '}
                  <Link href="/privacy" target="_blank">
                    개인정보 수집·이용
                  </Link>
                  에 동의해요
                </span>
              </label>
              <Button type="submit" className="contactSubmit">
                {state === 'sending' && (
                  <LoaderCircle
                    className="animate-spin motion-reduce:animate-none"
                    size={18}
                  />
                )}
                {state === 'sending' ? '확인 중…' : '문의 보내기'}
              </Button>
            </fieldset>
          )}
        </form>
      </div>
      <WorkspaceDialog open={guide} onOpenChange={setGuide} title="사용 가이드">
        <p>화면에서 기능을 직접 확인해 보세요.</p>
        <div className="grid gap-3 mt-5">
          <Link href="/onboarding/space">스페이스 만들기</Link>
          <Link href="/spaces/demo/templates">템플릿으로 문서 시작하기</Link>
          <Link href="/spaces/demo/board">문서 검토 흐름 보기</Link>
        </div>
      </WorkspaceDialog>
    </MarketingShell>
  );
}
