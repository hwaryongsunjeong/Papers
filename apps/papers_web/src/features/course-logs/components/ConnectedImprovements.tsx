'use client';
import { ConnectedReportDialog } from './ConnectedReportDialog';
import { courseOptions } from '../api/analytics';
import { CourseMetrics } from './CourseMetrics';
import { CourseFreshness } from './CourseFreshness';
import { kstTime } from '@/features/learning/utils/live-format';
import { pageLayouts } from '@/components/common/pageLayouts';
import { Panel, SectionTitle, StatStrip } from './parts';
import Link from 'next/link';
import { useState } from 'react';
import {
  useInfiniteQuery,
  useQuery,
  useQueryClient,
  useMutation,
} from '@tanstack/react-query';
import { z } from 'zod';
import {
  createImprovementSchema,
  type ImprovementRecord,
  type ImprovementCourse,
  type CreateImprovement,
} from '@papers/schemas';
import { useAuthenticatedIdentity } from '@/features/auth/components/WorkspaceAuth';
import {
  Button,
  Input,
  Textarea,
  FormSelect,
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from '@/components/ui';
import { PageTitle } from '@/components/common/PageTitle';
import {
  improvementKey,
  improvementCourse,
  listImprovements,
  createImprovement,
  updateImprovement,
  removeImprovement,
} from '../api/improvements-v2';
import { V2ApiError } from '@/lib/api/v2-client';
type Draft = {
  id?: string;
  version?: number;
  request_id: string;
  action: string;
  action_date: string;
  content_id: string | null;
  status: 'planned' | 'completed';
};
const today = () =>
  new Date(Date.now() + 9 * 3600000).toISOString().slice(0, 10);
export function ConnectedImprovements({ courseId }: { courseId: string }) {
  const session = useAuthenticatedIdentity();
  return (
    <Records
      key={`${session?.user.id}-${session?.user.role}-${courseId}`}
      courseId={courseId}
    />
  );
}
function Records({ courseId }: { courseId: string }) {
  const session = useAuthenticatedIdentity();
  const client = useQueryClient();
  const dashboard = useQuery({
    ...courseOptions(session?.user.id ?? '', courseId),
    enabled: !!session,
  });
  const track = dashboard.data?.course;
  const key = [...improvementKey, session?.user.id, courseId];
  const course = useQuery({
    queryKey: [...key, 'course'],
    queryFn: ({ signal }) => improvementCourse(courseId, signal),
    enabled: !!session,
    retry: false,
  });
  const list = useInfiniteQuery({
    queryKey: [...key, 'records', session?.user.role],
    initialPageParam: undefined as string | undefined,
    queryFn: ({ pageParam, signal }) =>
      listImprovements(courseId, pageParam, signal),
    getNextPageParam: (p) => p.next_cursor ?? undefined,
    enabled: !!session && !!course.data,
    retry: false,
  });
  const [reportOpen, setReportOpen] = useState(false);
  const [draft, setDraft] = useState<Draft | null>(null),
    [error, setError] = useState(''),
    [conflict, setConflict] = useState(false),
    [deleting, setDeleting] = useState(false);
  const mutation = useMutation({
    mutationFn: async ({
      draft,
      remove,
    }: {
      draft: Draft;
      remove: boolean;
    }) => {
      if (!session) throw new Error('로그인이 필요합니다.');
      if (remove && draft.id)
        return removeImprovement(courseId, draft.id, draft.version!, session);
      const input: CreateImprovement = createImprovementSchema.parse({
        request_id: draft.request_id,
        action: draft.action,
        action_date: draft.action_date,
        content_id: draft.content_id,
        status: draft.status,
      });
      if (draft.id) {
        const { request_id: _, ...fields } = input;
        void _;
        return updateImprovement(
          courseId,
          draft.id,
          { ...fields, version: draft.version! },
          session,
        );
      }
      return createImprovement(courseId, input, session);
    },
    onSuccess: () => client.invalidateQueries({ queryKey: key }),
    retry: false,
  });
  async function save(remove = false) {
    if (!draft || mutation.isPending) return;
    setError('');
    setConflict(false);
    try {
      await mutation.mutateAsync({ draft, remove });
      setDraft(null);
      setDeleting(false);
    } catch (e) {
      setError(
        e instanceof z.ZodError
          ? '내용·날짜·대상 수업을 확인해 주세요.'
          : e instanceof Error
            ? e.message
            : '저장하지 못했습니다.',
      );
      setConflict(
        e instanceof V2ApiError &&
          ['VERSION_CONFLICT', 'REQUEST_CONFLICT'].includes(e.code),
      );
    }
  }
  function open(record?: ImprovementRecord) {
    setError('');
    setConflict(false);
    setDeleting(false);
    setDraft(
      record
        ? { ...record, request_id: crypto.randomUUID() }
        : {
            request_id: crypto.randomUUID(),
            action: '',
            action_date: today(),
            content_id: null,
            status: 'planned',
          },
    );
  }
  const items = list.data?.pages.flatMap((p) => p.items) ?? [];
  return (
    <section data-workspace className={pageLayouts.courseAnalysis}>
      {dashboard.data && (
        <ConnectedReportDialog
          data={dashboard.data}
          open={reportOpen}
          onOpenChange={setReportOpen}
        />
      )}
      <Link
        href="/departments/service/learning-logs/courses"
        className="text-sm text-muted-foreground"
      >
        ← 강좌 로그
      </Link>
      <PageTitle>{course.data?.title ?? '강좌 개선 기록'}</PageTitle>
      {course.isPending && <p role="status">강좌를 불러오는 중…</p>}
      {course.isError && (
        <div role="alert">
          {course.error.message}
          <Button variant="outline" onClick={() => void course.refetch()}>
            다시 시도
          </Button>
        </div>
      )}
      {course.data && (
        <>
          <div className="flex flex-wrap items-center justify-between gap-3">
            <span className="rounded-full bg-[#f3f3f6] px-2.5 py-1 text-xs font-medium text-muted-foreground">
              {course.data.category_name}
            </span>
            <Button
              disabled={!dashboard.data}
              onClick={() => setReportOpen(true)}
            >
              보고서 생성
            </Button>
          </div>
          <nav
            aria-label="분석 영역"
            className="sticky top-[-24px] z-10 -my-3 flex gap-1 overflow-x-auto bg-background py-3 shadow-[0_0_0_100vmax_var(--pb-surface),0_1px_0_100vmax_var(--pb-border)] [clip-path:inset(0_-100vmax_-1px)] [scrollbar-width:none]! max-[681px]:top-[-20px]"
          >
            {[
              ['summary', '요약'],
              ...(dashboard.data
                ? [
                    ['flow', '학습 흐름'],
                    ['quiz', '퀴즈'],
                    ['reviews', '후기'],
                  ]
                : []),
              ['improvements', '개선 기록'],
            ].map(([id, label]) => (
              <a
                key={id}
                href={'#' + id}
                className="shrink-0 rounded-full px-3.5 py-1.5 text-sm font-medium text-muted-foreground no-underline transition-colors hover:bg-[#f3f3f6] hover:text-foreground"
              >
                {label}
              </a>
            ))}
          </nav>
          <section id="summary" className="grid scroll-mt-24 gap-5">
            <StatStrip
              items={[
                {
                  label: '수강 시작',
                  value: track ? String(track.cohort_learners) : '—',
                  sub: '최근 30일 처음 수강 시작 기준',
                },
                {
                  label: '완강률',
                  value: track?.cohort_learners
                    ? `${((track.completed_learners / track.cohort_learners) * 100).toFixed(1)}%`
                    : '—',
                  sub: '같은 수강 시작 집단 기준',
                },
                {
                  label: '평균 점수',
                  value: track?.average_quiz_score ?? '—',
                  sub: track ? '퀴즈 제출 ' + track.quiz_attempts + '건' : '',
                },
                {
                  label: '평균 별점',
                  value: track?.average_rating?.toFixed(1) ?? '—',
                  sub: track ? '후기 ' + track.reviews + '건' : '',
                },
              ]}
            />
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-muted-foreground">
              {dashboard.isError ? (
                <span role="alert">강좌 집계를 불러오지 못했어요.</span>
              ) : dashboard.data ? (
                '최근 30일 · ' + kstTime(dashboard.data.refreshed_at) + ' 갱신'
              ) : (
                '집계를 불러오는 중…'
              )}
              <Button
                variant="outline"
                disabled={dashboard.isFetching}
                onClick={() => void dashboard.refetch()}
              >
                새로고침
              </Button>
            </div>
            {dashboard.data && (
              <CourseFreshness refreshedAt={dashboard.data.refreshed_at} />
            )}
          </section>
          {dashboard.data && <CourseMetrics data={dashboard.data} />}
          <section id="improvements" className="scroll-mt-24">
            <SectionTitle
              title="개선 기록"
              action={
                <Button
                  disabled={
                    mutation.isPending || list.isPending || list.isError
                  }
                  onClick={() => open()}
                >
                  개선 기록 추가
                </Button>
              }
            />
            <Panel>
              {list.isPending && <p role="status">개선 기록을 불러오는 중…</p>}
              {list.isError && (
                <div role="alert">
                  {list.error.message}
                  <Button variant="outline" onClick={() => void list.refetch()}>
                    다시 시도
                  </Button>
                </div>
              )}
              {list.isSuccess && !items.length && (
                <p className="rounded-xl bg-muted/40 p-8 text-center text-muted-foreground">
                  아직 개선 기록이 없어요.
                </p>
              )}
              <ol className="relative m-0 grid list-none gap-5 p-0 pl-5 before:absolute before:top-2 before:bottom-2 before:left-[5px] before:w-px before:bg-[#e7e7ea]">
                {items.map((item) => (
                  <li key={item.id} className="relative">
                    <span
                      aria-hidden
                      className={`absolute top-1.5 -left-5 size-[11px] rounded-full border-2 border-white ${item.status === 'completed' ? 'bg-[#3f8a7c]' : 'bg-[#c9c9d1]'}`}
                    />
                    <div className="flex flex-wrap items-center justify-between gap-3">
                      <p className="text-xs text-muted-foreground">
                        <time>{item.action_date}</time> · {item.author.name} ·{' '}
                        <strong className="text-foreground">
                          {item.status === 'completed' ? '완료' : '예정'}
                        </strong>
                      </p>
                      {item.editable && (
                        <Button
                          variant="outline"
                          size="sm"
                          disabled={mutation.isPending}
                          onClick={() => open(item)}
                        >
                          수정
                        </Button>
                      )}
                    </div>
                    <p className="mt-3 whitespace-pre-wrap break-words text-sm">
                      {item.action}
                    </p>
                    <p className="mt-2 text-xs text-muted-foreground">
                      {item.content_id
                        ? (course.data.contents.find(
                            (c) => c.content_id === item.content_id,
                          )?.title ?? '이전에 연결된 수업')
                        : '강좌 전체'}
                    </p>
                  </li>
                ))}
              </ol>
              {list.hasNextPage && (
                <Button
                  variant="outline"
                  disabled={list.isFetchingNextPage}
                  onClick={() => void list.fetchNextPage()}
                >
                  기록 더 보기
                </Button>
              )}
            </Panel>
          </section>
        </>
      )}
      <Dialog
        open={!!draft}
        onOpenChange={(open) => {
          if (!open && !mutation.isPending) setDraft(null);
        }}
      >
        <DialogContent
          aria-describedby={undefined}
          className="max-h-[90dvh] overflow-y-auto sm:max-w-lg"
        >
          <DialogHeader>
            <DialogTitle>
              {draft?.id ? '개선 기록 수정' : '개선 기록 추가'}
            </DialogTitle>
          </DialogHeader>
          {draft && course.data && (
            <form
              onSubmit={(e) => {
                e.preventDefault();
                void save();
              }}
              className="space-y-4"
            >
              <fieldset
                disabled={mutation.isPending || deleting}
                className="m-0 space-y-4 border-0 p-0"
              >
                <DraftFields
                  draft={draft}
                  setDraft={setDraft}
                  course={course.data}
                />
              </fieldset>
              {error && (
                <div role="alert" className="text-sm text-destructive">
                  {error}
                  {conflict && (
                    <p className="mt-2 text-muted-foreground">
                      입력 내용은 유지됩니다. 복사해 둔 뒤 닫고 목록을 새로
                      불러와 주세요.
                    </p>
                  )}
                </div>
              )}
              {conflict && (
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => void list.refetch()}
                >
                  목록 새로 불러오기
                </Button>
              )}
              {deleting ? (
                <div role="alert" className="space-y-3 rounded-lg bg-muted p-3">
                  <p>이 개선 기록을 삭제할까요?</p>
                  <Button
                    type="button"
                    disabled={mutation.isPending}
                    onClick={() => void save(true)}
                  >
                    삭제 확인
                  </Button>
                  <Button
                    type="button"
                    variant="ghost"
                    disabled={mutation.isPending}
                    onClick={() => setDeleting(false)}
                  >
                    삭제 취소
                  </Button>
                </div>
              ) : (
                <div className="flex justify-end gap-2">
                  {draft.id && (
                    <Button
                      type="button"
                      variant="ghost"
                      disabled={mutation.isPending}
                      className="mr-auto text-destructive"
                      onClick={() => setDeleting(true)}
                    >
                      삭제
                    </Button>
                  )}
                  <Button
                    type="button"
                    variant="outline"
                    disabled={mutation.isPending}
                    onClick={() => setDraft(null)}
                  >
                    닫기
                  </Button>
                  <Button type="submit" disabled={mutation.isPending}>
                    {mutation.isPending ? '저장 중…' : '저장'}
                  </Button>
                </div>
              )}
            </form>
          )}
        </DialogContent>
      </Dialog>
    </section>
  );
}
function DraftFields({
  draft,
  setDraft,
  course,
}: {
  draft: Draft;
  setDraft: (draft: Draft) => void;
  course: ImprovementCourse;
}) {
  return (
    <>
      <div className="grid gap-2 text-sm">
        <label htmlFor="improvement-action">조치 내용</label>
        <Textarea
          id="improvement-action"
          required
          maxLength={2000}
          value={draft.action}
          onChange={(e) => setDraft({ ...draft, action: e.target.value })}
          placeholder="계획하거나 완료한 개선 조치를 적어 주세요."
        />
      </div>
      <div className="grid grid-cols-2 gap-3">
        <label className="grid gap-2 text-sm">
          조치 날짜
          <Input
            type="date"
            required
            min="1000-01-01"
            max="9999-12-31"
            value={draft.action_date}
            onChange={(e) =>
              setDraft({ ...draft, action_date: e.target.value })
            }
          />
        </label>
        <label className="grid gap-2 text-sm">
          상태
          <FormSelect
            aria-label="상태"
            value={draft.status}
            onValueChange={(status) =>
              setDraft({ ...draft, status: status as Draft['status'] })
            }
          >
            <option value="planned">예정</option>
            <option value="completed">완료</option>
          </FormSelect>
        </label>
      </div>
      <label className="grid gap-2 text-sm">
        대상 수업
        <FormSelect
          aria-label="대상 수업"
          value={draft.content_id ?? ''}
          onValueChange={(value) =>
            setDraft({ ...draft, content_id: value === '' ? null : value })
          }
        >
          <option value="">강좌 전체</option>
          {course.contents.map((c) => (
            <option key={c.content_id} value={c.content_id}>
              {c.title}
            </option>
          ))}
          {draft.content_id &&
            !course.contents.some((c) => c.content_id === draft.content_id) && (
              <option value={draft.content_id}>
                이전에 연결된 수업 — 다시 선택해 주세요
              </option>
            )}
        </FormSelect>
      </label>
    </>
  );
}
