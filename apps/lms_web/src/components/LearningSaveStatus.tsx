'use client';
import { useLearningSave } from '@/lib/learning';
export function LearningSaveStatus() {
  const { status, retry, discard } = useLearningSave();
  return status === 'error' || status === 'invalid' ? (
    <div role="alert" className="rounded-xl bg-red-50 p-3 text-sm">
      학습 기록을 저장하지 못했습니다. 이 탭에서 다시 시도해 주세요.
      <button
        type="button"
        onClick={retry}
        className="min-h-11 px-3 font-bold text-brand"
      >
        저장 재시도
      </button>
      {status === 'invalid' && (
        <button type="button" onClick={discard} className="min-h-11 px-3">
          저장할 수 없는 기록 1건 건너뛰기
        </button>
      )}
    </div>
  ) : (
    <p role="status" className="text-xs text-sub">
      {status === 'saving'
        ? '학습 기록 저장 중…'
        : '학습 기록이 서버에 저장됩니다.'}
    </p>
  );
}
