'use client';
import { authClassNames } from '@/features/auth/components/authStyles';

import { Motion } from '@/components/common/Motion';

import {
  CalendarClock,
  Check,
  CheckCircle2,
  Copy,
  Mail,
  Send,
} from 'lucide-react';

import { Button, Input } from '@/components/ui';
import { FormField } from '@/components/common/FormField';

import type { AdministratorSetupFormState } from '../hooks/useAdministratorSetupFormState';
export function AdministratorSetupStage(model: AdministratorSetupFormState) {
  const {
    query,
    email,
    setEmail,
    setEditingInvite,
    busy,
    setError,
    link,
    notice,
    setNotice,
    setConfirm,
    linkInput,
    submitButton,
    copyButton,
    emailInput,
    pendingButton,
    stageContainer,
    focusRequestedRef,
    dialogCancelledRef,
    existingAdmin,
    finished,
    pending,
    stage,
    showError,
    expiry,
    editInvitation,
    createInvitation,
  } = model;
  return (
    <Motion preset="stage" key={stage}>
      <div
        className={'administratorStage'}

        data-stage={stage}
        ref={stageContainer}
        role="group"
        tabIndex={-1}
        aria-label={
          busy
            ? '초대 링크를 만들고 있어요'
            : finished
              ? '관리자 등록 완료'
              : '관리자 초대'
        }
        aria-busy={busy}
      >
        {finished ? (
          <section
            className={authClassNames(
              'administratorInviteCard administratorComplete',
            )}
            aria-label="관리자 등록 완료"
          >
            <span className={authClassNames('administratorStateIcon')}>
              <CheckCircle2 size={24} />
            </span>
            <h2>관리자 등록을 마쳤어요</h2>
            <p>이제 관리자와 함께 회사 업무를 시작할 수 있어요.</p>
          </section>
        ) : query.data && !query.data.canInvite ? (
          <p role="status" className={'text-sm leading-7'}>
            최초 관리자 지정은 회사를 만든 임원이 진행해요. 관리자 추가는 기존
            관리자에게 요청해 주세요.
          </p>
        ) : (
          query.data?.canInvite &&
          (stage === 'pending' ? (
            <section
              className={authClassNames('administratorInviteCard')}
              aria-label="초대 대기"
            >
              <div className={authClassNames('administratorCardHeading')}>
                <span className={authClassNames('administratorStateIcon')}>
                  <Send size={21} />
                </span>
                <span className={authClassNames('administratorStatus')}>
                  초대 대기
                </span>
              </div>
              <div className={authClassNames('administratorRecipient')}>
                <h2>초대 수락을 기다리고 있어요</h2>
                <p>{query.data.pendingEmail}</p>
              </div>
              {expiry && !Number.isNaN(expiry.getTime()) && (
                <p className={authClassNames('administratorExpiry')}>
                  <CalendarClock size={15} aria-hidden="true" />
                  <time dateTime={query.data.expiresAt}>
                    {expiry.toLocaleDateString('ko-KR', {
                      month: 'long',
                      day: 'numeric',
                    })}
                    까지 유효
                  </time>
                </p>
              )}
              <div className={authClassNames('administratorCardActions')}>
                <Button
                  ref={pendingButton}
                  variant="outline"
                  onClick={editInvitation}
                >
                  초대 링크 다시 만들기
                </Button>
              </div>
            </section>
          ) : stage === 'form' ? (
            <form
              onSubmit={(e) => {
                e.preventDefault();
                if (busy) return;
                if (pending) {
                  dialogCancelledRef.current = true;
                  setConfirm('replace');
                } else void createInvitation();
              }}
            >
              <FormField id="administrator-email" label="관리자 이메일">
                <Input
                  id="administrator-email"
                  name="administratorEmail"
                  type="email"
                  autoComplete="email"
                  required
                  disabled={busy}
                  value={email}
                  placeholder="이메일 주소를 입력해 주세요"
                  ref={emailInput}
                  aria-describedby={
                    showError ? 'administrator-invite-error' : undefined
                  }
                  onChange={(e) => {
                    setEmail(e.target.value);
                    setError(undefined);
                  }}
                />
              </FormField>
              <div className={authClassNames('administratorFormActions')}>
                {pending && (
                  <Button
                    type="button"
                    variant="ghost"
                    disabled={busy}
                    onClick={() => {
                      focusRequestedRef.current = true;
                      setEditingInvite(false);
                      setError(undefined);
                    }}
                  >
                    취소
                  </Button>
                )}
                <Button
                  ref={submitButton}
                  type="submit"
                  className={authClassNames('administratorSubmit')}
                  disabled={busy}
                >
                  <Mail size={16} />
                  {busy
                    ? '만드는 중…'
                    : pending
                      ? '새 링크 만들기'
                      : '초대 링크 만들기'}
                </Button>
              </div>
            </form>
          ) : (
            <section
              className={authClassNames('administratorInviteCard')}
              aria-label="초대 링크 전달"
            >
              <div className={authClassNames('administratorCardHeading')}>
                <span className={authClassNames('administratorStateIcon')}>
                  <Check size={22} />
                </span>
                <span className={authClassNames('administratorStatus')}>
                  전달 준비 완료
                </span>
              </div>
              <div className={authClassNames('administratorRecipient')}>
                <h2>초대 링크가 준비됐어요</h2>
                <p>{email}</p>
              </div>
              <p className={authClassNames('administratorLinkHint')}>
                링크를 복사해 관리자에게 전달해 주세요.
              </p>
              <div className={authClassNames('administratorCopyRow')}>
                <Input
                  aria-label="관리자 초대 링크"
                  ref={linkInput}
                  value={link}
                  readOnly
                  onFocus={(e) => e.target.select()}
                />
                <Button
                  ref={copyButton}
                  onClick={async () => {
                    try {
                      await navigator.clipboard.writeText(link);
                      setNotice('링크를 복사했어요.');
                    } catch {
                      linkInput.current?.focus();
                      linkInput.current?.select();
                      setNotice('링크를 선택했어요. 직접 복사해 주세요.');
                    }
                  }}
                >
                  <Copy size={15} />
                  복사
                </Button>
              </div>
              <p
                className={authClassNames('administratorLinkNote')}
                role={notice ? 'status' : undefined}
              >
                {notice || '화면을 나가기 전에 복사해 주세요.'}
              </p>
              {existingAdmin && (
                <div className={authClassNames('administratorCardActions')}>
                  <Button
                    variant="outline"
                    onClick={() => {
                      dialogCancelledRef.current = true;
                      setConfirm('next');
                    }}
                  >
                    다른 관리자 초대하기
                  </Button>
                </div>
              )}
            </section>
          ))
        )}
      </div>
    </Motion>
  );
}
