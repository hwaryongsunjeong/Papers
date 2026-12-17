'use client';
import { useCallback, useEffect, useRef, useState } from 'react';
import { Star } from 'lucide-react';
import {
  lmsReviewWriteSchema,
  type LmsReview,
  type LmsReviewWrite,
  type LmsReviewQuery,
} from '@papers/schemas';
import { useLearner } from './LearnerProvider';
import { useCatalog } from '@/lib/catalog/use-catalog';
import { CatalogError } from '@/lib/catalog/api';
import { getReviews, getOwnReview, saveReview } from '@/lib/reviews';
import { Stars } from './Stars';
const button =
  'min-h-11 rounded-xl border border-line px-4 text-sm font-semibold disabled:cursor-not-allowed disabled:opacity-50';
export function Reviews({
  trackId,
  onSaved,
}: {
  trackId: string;
  onSaved: () => void;
}) {
  const learner = useLearner();
  const [revision, setRevision] = useState(0);
  const [sort, setSort] = useState<LmsReviewQuery['sort']>('created_at:desc');
  function saved() {
    setRevision((v) => v + 1);
    onSaved();
  }
  return (
    <section
      id="reviews"
      aria-labelledby="reviews-heading"
      className="scroll-mt-32 space-y-6"
    >
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 id="reviews-heading" className="m-0 text-xl font-bold">
          수강평
        </h2>
        <label className="text-sm text-sub">
          정렬{' '}
          <select
            aria-label="수강평 정렬"
            className="min-h-11 rounded-lg border border-line bg-white px-2"
            value={sort}
            onChange={(e) => setSort(e.target.value as LmsReviewQuery['sort'])}
          >
            <option value="created_at:desc">최신 작성순</option>
            <option value="rating:desc">별점 높은순</option>
            <option value="rating:asc">별점 낮은순</option>
          </select>
        </label>
      </div>
      {learner.error ? (
        <div role="alert">
          <p>학습자 정보를 불러오지 못했습니다.</p>
          <button className={button} type="button" onClick={learner.retry}>
            학습자 다시 불러오기
          </button>
        </div>
      ) : learner.selected ? (
        <ReviewComposer
          key={learner.selected.user_id + ':' + trackId}
          user={learner.selected.user_id}
          name={learner.selected.name}
          track={trackId}
          onSaved={saved}
        />
      ) : (
        <p role="status" className="text-sm text-sub">
          학습자를 선택해 주세요.
        </p>
      )}
      <ReviewPages
        key={trackId + ':' + sort + ':' + revision}
        track={trackId}
        sort={sort}
      />
    </section>
  );
}
function ReviewComposer({
  user,
  name,
  track,
  onSaved,
}: {
  user: string;
  name: string;
  track: string;
  onSaved: () => void;
}) {
  const load = useCallback(
    (signal: AbortSignal) => getOwnReview(user, track, signal),
    [user, track],
  );
  const state = useCatalog(user + ':' + track, load, true);
  const retry = state.retry;
  const [success, setSuccess] = useState(false);
  useEffect(() => {
    const refresh = () => retry();
    window.addEventListener('lms-learning-saved', refresh);
    return () => window.removeEventListener('lms-learning-saved', refresh);
  }, [retry]);
  return (
    <div className="rounded-2xl border border-line bg-surface p-5">
      <h3 className="m-0 text-base font-bold">{name}님의 수강평</h3>
      {success && (
        <p role="status" className="text-sm text-brand">
          수강평을 저장했습니다.
        </p>
      )}
      {state.error ? (
        <div role="alert">
          <p className="text-sm">내 수강평을 불러오지 못했습니다.</p>
          <button className={button} type="button" onClick={retry}>
            내 수강평 다시 불러오기
          </button>
        </div>
      ) : !state.data ? (
        <p role="status" className="text-sm text-sub">
          내 수강평을 불러오는 중이에요.
        </p>
      ) : !state.data.can_review ? (
        <p className="text-sm leading-6 text-sub">
          강좌 학습을 시작한 뒤 수강평을 작성할 수 있어요.
        </p>
      ) : (
        <ReviewForm
          key={state.data.review?.version ?? 0}
          review={state.data.review}
          user={user}
          track={track}
          reload={() => {
            setSuccess(false);
            retry();
          }}
          changed={() => setSuccess(false)}
          onSaved={() => {
            setSuccess(true);
            retry();
            onSaved();
          }}
        />
      )}
    </div>
  );
}
function ReviewForm({
  review,
  user,
  track,
  reload,
  changed,
  onSaved,
}: {
  review: LmsReview | null;
  user: string;
  track: string;
  reload: () => void;
  changed: () => void;
  onSaved: () => void;
}) {
  const [rating, setRating] = useState(review?.rating ?? 0),
    [text, setText] = useState(review?.text ?? '');
  const [saving, setSaving] = useState(false),
    [error, setError] = useState(''),
    [conflict, setConflict] = useState(false);
  const pending = useRef<LmsReviewWrite | null>(null),
    active = useRef(true);
  useEffect(() => {
    active.current = true;
    return () => {
      active.current = false;
    };
  }, []);
  function edited() {
    pending.current = null;
    setError('');
    changed();
  }
  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (saving || conflict) return;
    const parsed = lmsReviewWriteSchema.safeParse(
      pending.current ?? {
        request_id: crypto.randomUUID(),
        expected_version: review?.version ?? 0,
        rating,
        text,
      },
    );
    if (!parsed.success) {
      setError('별점 1~5점과 수강평 1~2000자를 입력해 주세요.');
      return;
    }
    pending.current = parsed.data;
    setSaving(true);
    setError('');
    try {
      await saveReview(user, track, parsed.data);
      if (active.current) {
        pending.current = null;
        onSaved();
      }
    } catch (e) {
      if (active.current) {
        setConflict(e instanceof CatalogError && e.status === 409);
        setError(
          e instanceof CatalogError
            ? e.message
            : '수강평을 저장하지 못했습니다. 입력은 유지했으니 다시 시도해 주세요.',
        );
      }
    } finally {
      if (active.current) setSaving(false);
    }
  }
  return (
    <form onSubmit={submit} className="mt-4 space-y-4">
      <fieldset
        disabled={saving || conflict}
        className="m-0 min-w-0 border-0 p-0"
      >
        <legend className="mb-2 text-sm font-semibold">별점</legend>
        <div className="flex flex-wrap gap-2">
          {[1, 2, 3, 4, 5].map((n) => (
            <label key={n} className="cursor-pointer">
              <input
                className="peer sr-only"
                type="radio"
                name="review-rating"
                aria-label={`${n}점`}
                value={n}
                checked={rating === n}
                onChange={() => {
                  setRating(n);
                  edited();
                }}
              />
              <span className="flex min-h-11 min-w-11 items-center justify-center gap-1 rounded-lg border border-line bg-white px-2 text-sm peer-checked:border-brand peer-checked:text-brand peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-brand">
                <Star
                  size={16}
                  aria-hidden
                  className={rating >= n ? 'fill-star text-star' : 'text-sub'}
                />
                {n}
              </span>
            </label>
          ))}
        </div>
      </fieldset>
      <label className="block text-sm font-semibold">
        수강평 내용
        <textarea
          aria-label="수강평 내용"
          value={text}
          maxLength={2000}
          disabled={saving || conflict}
          onChange={(e) => {
            setText(e.target.value);
            edited();
          }}
          rows={4}
          className="mt-2 block w-full resize-y rounded-xl border border-line bg-white p-3 text-sm font-normal leading-6"
          aria-describedby="review-help review-error"
        />
      </label>
      <p id="review-help" className="text-xs text-sub">
        {text.length}/2000자 · 수강평은 다른 체험 학습자에게 공개됩니다.
      </p>
      {error && (
        <p id="review-error" role="alert" className="text-sm text-brand">
          {error}
        </p>
      )}
      {conflict ? (
        <button className={button} type="button" onClick={reload}>
          최신 수강평 불러오기
        </button>
      ) : (
        <button
          type="submit"
          disabled={
            saving ||
            (!error && rating === review?.rating && text === review?.text)
          }
          className="min-h-11 rounded-xl bg-brand px-5 text-sm font-semibold text-white disabled:cursor-not-allowed disabled:opacity-50"
        >
          {saving
            ? '저장 중…'
            : error
              ? '수강평 저장 다시 시도'
              : review
                ? '수강평 수정 저장'
                : '수강평 등록'}
        </button>
      )}
    </form>
  );
}
function ReviewPages({
  track,
  sort,
}: {
  track: string;
  sort: LmsReviewQuery['sort'];
}) {
  const [cursors, setCursors] = useState<(string | undefined)[]>([undefined]);
  const cursor = cursors.at(-1);
  const load = useCallback(
    (signal: AbortSignal) =>
      getReviews(track, { sort, limit: 20, cursor }, signal),
    [track, sort, cursor],
  );
  const state = useCatalog(track + ':' + sort + ':' + (cursor ?? ''), load);
  if (state.error)
    return (
      <div role="alert">
        <p className="text-sm text-sub">수강평 목록을 불러오지 못했습니다.</p>
        <button type="button" className={button} onClick={state.retry}>
          수강평 목록 다시 불러오기
        </button>
      </div>
    );
  if (!state.data)
    return (
      <p role="status" className="text-sm text-sub">
        수강평을 불러오는 중이에요.
      </p>
    );
  return (
    <div>
      {!state.data.items.length ? (
        <p className="rounded-xl bg-surface p-5 text-sm text-sub">
          아직 수강평이 없어요.
        </p>
      ) : (
        <ul
          aria-label="수강평 목록"
          className="m-0 list-none divide-y divide-line p-0"
        >
          {state.data.items.map((r) => (
            <li key={r.review_id} className="py-5">
              <div className="flex flex-wrap items-center gap-3 text-sm">
                <strong>{r.learner_name}</strong>
                <Stars rating={r.rating} />
                <span className="text-xs text-sub">
                  {r.completed_at_review ? '완강 후 작성' : '학습 중 작성'}
                </span>
              </div>
              <p className="whitespace-pre-wrap break-words text-sm leading-7">
                {r.text}
              </p>
              <p className="text-xs text-sub">
                작성 {r.created_at.slice(0, 10)}
                {r.updated_at !== r.created_at ? ' · 수정됨' : ''}
              </p>
            </li>
          ))}
        </ul>
      )}
      <div className="mt-4 flex gap-3">
        {cursors.length > 1 && (
          <button
            type="button"
            className={button}
            onClick={() => setCursors((v) => v.slice(0, -1))}
          >
            이전 수강평
          </button>
        )}
        {state.data.next_cursor && (
          <button
            type="button"
            className={button}
            onClick={() => setCursors((v) => [...v, state.data!.next_cursor!])}
          >
            다음 수강평
          </button>
        )}
      </div>
    </div>
  );
}
