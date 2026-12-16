'use client';
import { useCallback } from 'react';
import Link from 'next/link';
import { useLearner } from './LearnerProvider';
import { getTracks } from '@/lib/catalog/api';
import { useCatalog } from '@/lib/catalog/use-catalog';
import { GuardianConsent } from './GuardianConsent';
import { TrackCard } from './TrackCard';
export function MyLearning({ compact = false }: { compact?: boolean }) {
  const learner = useLearner();
  const load = useCallback((signal: AbortSignal) => getTracks({}, signal), []);
  const tracks = useCatalog('enrollment-tracks', load);
  const error = learner.error || learner.enrollmentError || tracks.error;
  if (error)
    return (
      <section className="my-8 rounded-2xl bg-surface p-6" role="alert">
        <h2 className="text-lg font-bold">수강 현황을 불러올 수 없어요</h2>
        <p className="text-sm text-sub">
          연결 상태를 확인한 뒤 다시 시도해 주세요.
        </p>
        <button
          type="button"
          onClick={() => {
            if (learner.error) learner.retry();
            if (learner.enrollmentError) learner.retryEnrollments();
            if (tracks.error) tracks.retry();
          }}
          className="min-h-11 rounded-xl bg-brand px-5 text-sm font-semibold text-white"
        >
          수강 현황 다시 연결
        </button>
      </section>
    );
  if (
    !learner.learners ||
    (learner.selected && (!learner.enrollments || !tracks.data))
  )
    return (
      <p role="status" className="my-8 text-sm text-sub">
        수강 현황을 불러오고 있어요.
      </p>
    );
  if (!learner.selected)
    return (
      <p role="status" className="my-8 text-sm text-sub">
        선택할 수 있는 학습자가 없습니다.
      </p>
    );
  const items = learner.enrollments ?? [];
  const shown = compact ? items.slice(0, 3) : items;
  return (
    <section className="my-10" aria-label="수강 현황">
      <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
        <h2 className="m-0 text-xl font-bold">
          {learner.selected.name}님의 {compact ? '이어서 학습하기' : '내 학습'}
        </h2>
        {compact && (
          <Link
            href="/courses?mine=1"
            className="py-3 text-sm font-semibold text-brand"
          >
            내 학습 전체
          </Link>
        )}
      </div>
      {!compact && (
        <p className="mb-6 text-sm text-sub">
          수강 {items.length}개 · 완강{' '}
          {items.filter((item) => item.completed).length}개
        </p>
      )}
      {!compact && (
        <GuardianConsent
          key={learner.selected.user_id}
          userId={learner.selected.user_id}
        />
      )}
      {!items.length ? (
        <div className="rounded-2xl bg-surface p-8 text-center">
          <p role="status" className="text-sm text-sub">
            아직 수강 중인 강좌가 없어요.
          </p>
          <Link
            href="/courses"
            className="inline-block py-3 text-sm font-semibold text-brand"
          >
            강좌 둘러보기
          </Link>
        </div>
      ) : (
        <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
          {shown.map((item) => {
            const track = tracks.data?.items.find(
              (t) => t.track_id === item.track_id,
            );
            return (
              <article
                key={item.track_id}
                data-testid={`enrollment-${item.track_id}`}
                className="min-w-0 rounded-2xl border border-line p-4"
              >
                {track ? (
                  <TrackCard track={track} />
                ) : (
                  <Link
                    href={`/courses/${item.track_id}`}
                    className="text-sm font-semibold text-brand"
                  >
                    강좌 정보 확인
                  </Link>
                )}
                <div className="mt-4 border-t border-line pt-4">
                  <div className="mb-2 flex justify-between text-sm">
                    <span>{item.completed ? '완강' : '학습 중'}</span>
                    <strong>{item.progress}%</strong>
                  </div>
                  <progress
                    aria-label={`${track?.title ?? item.track_id} 학습 진도`}
                    max={100}
                    value={item.progress}
                    className="h-2 w-full accent-brand"
                  />
                  <p className="text-xs text-sub">
                    완료한 수업 {item.completed_content_ids.length}개
                  </p>
                  <Link
                    href={`/courses/${item.track_id}`}
                    className="mt-2 block rounded-xl bg-brand px-4 py-3 text-center text-sm font-semibold text-white no-underline"
                  >
                    강좌 이어보기
                  </Link>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </section>
  );
}
