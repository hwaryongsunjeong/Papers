'use client';
import { useLearner } from './LearnerProvider';
export function LearnerPicker() {
  const { learners, selected, select, error, retry } = useLearner();
  if (error)
    return (
      <button
        type="button"
        onClick={retry}
        className="min-h-11 rounded-lg border border-line px-3 text-xs text-brand"
      >
        학습자 다시 불러오기
      </button>
    );
  return (
    <label className="flex shrink-0 items-center gap-2 text-xs font-semibold text-sub">
      <span className="hidden lg:inline">체험 학습자</span>
      <select
        aria-label="체험 학습자"
        value={selected?.user_id ?? ''}
        disabled={!learners?.length}
        onChange={(e) => select(e.target.value)}
        className="min-h-10 max-w-[24vw] rounded-full bg-surface px-2 text-xs text-ink sm:max-w-48 sm:px-4 sm:text-sm"
      >
        {!learners?.length && (
          <option value="">{learners ? '학습자 없음' : '불러오는 중'}</option>
        )}
        {learners?.map((learner) => (
          <option key={learner.user_id} value={learner.user_id}>
            {learner.name}
          </option>
        ))}
      </select>
    </label>
  );
}
