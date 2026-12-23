'use client';
import { useApiMutation } from '@/lib/api/use-api-mutation';
import { useRef, useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useRouter } from 'next/navigation';
import { displayTitle, learnerDisplay } from '../utils/learner-display';
import { CircleCheck, FileCheck2 } from 'lucide-react';
import {
  learningReportDataSchema,
  type LearningDashboardResponse,
} from '@papers/schemas';
import { Button, FormSelect } from '@/components/ui';
import { WorkspaceDialog } from '@/features/workspace/components/WorkspaceDialog';
import { useAuthenticatedIdentity } from '@/features/auth/components/WorkspaceAuth';
import {
  documentDetailKey,
  documentListKey,
  readDocumentV2,
} from '@/features/documents/api/documents-v2';
import { homeKey } from '@/features/home/api/home-v2';
import {
  createAutomaticReport,
  ReportJobFailed,
} from '@/features/documents/api/automatic-reports';
import { learningDashboardV2Options } from '../api/dashboard-v2';
import { Paper } from './ReportParts';
import { PeriodField, Footer, Waiting } from './LearningDialogs';
import {
  ParentReportDocument,
  ParentReportPaper,
} from './ParentReportDocument';
import { SummaryReportDocument } from './SummaryReportDocument';
import type { LearningReportPeriod } from '../utils/reports';

export function LiveLearningReportDialog({
  kind,
  initialPeriod,
  initialLearner,
  open,
  onOpenChange,
}: {
  kind: 'lms_summary' | 'lms_parent';
  initialPeriod: LearningReportPeriod;
  initialLearner?: string;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const session = useAuthenticatedIdentity()!;
  const client = useQueryClient();
  const router = useRouter();
  const [period, setPeriod] = useState(initialPeriod);
  const [userId, setUserId] = useState(initialLearner ?? '');
  const requestIds = useRef(new Map<string, string>());
  const lock = useRef(false);
  const [createdId, setCreatedId] = useState<string | null>(null);
  const overview = useQuery({
    ...learningDashboardV2Options(session.user.id, { period }),
    enabled: open && !createdId,
  });
  const learners: LearningDashboardResponse['learners'] =
    overview.data?.learners ?? [];
  const selected = learners.find((a) => a.user_id === userId);
  const snapshot = useQuery({
    queryKey: documentDetailKey(createdId ?? ''),
    queryFn: ({ signal }) => readDocumentV2(createdId!, signal),
    enabled: open && !!createdId,
    retry: false,
  });
  const parsed = learningReportDataSchema.safeParse(snapshot.data?.report_data);
  const report =
    parsed.success && parsed.data.kind === kind ? parsed.data : null;
  const create = useApiMutation<
    void,
    Awaited<ReturnType<typeof createAutomaticReport>>
  >({
    csrfToken: session.csrf_token,
    errorToast: false,
    mutationFn: () => {
      const key = JSON.stringify([kind, period, userId]);
      if (!requestIds.current.has(key))
        requestIds.current.set(key, crypto.randomUUID());
      const request_id = requestIds.current.get(key)!;
      return createAutomaticReport(
        kind === 'lms_parent'
          ? { kind, period, user_id: userId, request_id }
          : { kind, period, user_id: userId || undefined, request_id },
        session,
      ).catch((error: unknown) => {
        if (error instanceof ReportJobFailed) requestIds.current.delete(key);
        throw error;
      });
    },
    onSuccess: (result) => {
      setCreatedId(result.document_id);
      void client.invalidateQueries({ queryKey: documentListKey });
      void client.invalidateQueries({ queryKey: homeKey });
    },
  });
  const start = async () => {
    if (lock.current || createdId) return;
    lock.current = true;
    try {
      await create.mutateAsync();
    } catch {
      /* Keep selection and idempotency key for retry. */
    } finally {
      lock.current = false;
    }
  };
  const error = create.error ?? snapshot.error ?? overview.error;
  const noLogs =
    overview.data && (userId ? !selected?.events : !overview.data.totals.logs);
  return (
    <WorkspaceDialog
      reportFooter={
        <Footer
          note={
            createdId
              ? '검토 문서로 등록했습니다.'
              : create.isPending
                ? '보고서를 생성 중입니다. 이 창을 닫아도 작업은 계속됩니다.'
                : '칸반 검토 열에 등록합니다. 메일은 발송하지 않습니다.'
          }
          onClose={() => onOpenChange(false)}
        >
          {createdId && (
            <Button
              variant="outline"
              onClick={() => {
                requestIds.current.delete(
                  JSON.stringify([kind, period, userId]),
                );
                setCreatedId(null);
                create.reset();
              }}
            >
              새 문서 만들기
            </Button>
          )}
          {createdId ? (
            <Button onClick={() => router.push(`/documents/${createdId}`)}>
              <FileCheck2 size={15} aria-hidden />
              만든 문서 열기
            </Button>
          ) : (
            <Button
              disabled={
                create.isPending ||
                overview.isPending ||
                overview.isError ||
                (!!userId && !selected) ||
                !!noLogs ||
                (kind === 'lms_parent' && !selected)
              }
              onClick={() => void start()}
            >
              <FileCheck2 size={15} aria-hidden />
              {create.isPending
                ? '생성 중…'
                : create.isError
                  ? '다시 시도'
                  : '생성하기'}
            </Button>
          )}
        </Footer>
      }
      open={open}
      onOpenChange={onOpenChange}
      title={
        kind === 'lms_parent'
          ? '학부모용 보고서 미리보기'
          : '학습 통합 보고서 미리보기'
      }
    >
      <div className="flex min-h-full flex-col">
        <fieldset
          disabled={create.isPending || !!createdId}
          className="m-0 mt-4 min-w-0 border-0 p-0"
        >
          <PeriodField
            value={period}
            onChange={(value) => {
              setPeriod(value);
              create.reset();
            }}
            lead={
              <label className="flex flex-wrap items-center gap-2">
                <span className="font-semibold">학습자</span>
                <FormSelect
                  aria-label="보고서 학습자"
                  value={userId}
                  onValueChange={(value) => {
                    setUserId(value);
                    create.reset();
                  }}
                  wide
                  className="w-72 max-w-full"
                >
                  <option value="">
                    {kind === 'lms_parent' ? '학습자 선택' : '전체 학습자'}
                  </option>
                  {userId && !selected && (
                    <option value={userId}>{userId}</option>
                  )}
                  {learners.map((a) => (
                    <option key={a.user_id} value={a.user_id}>
                      <span className="inline-flex w-full items-center gap-3">
                        {learnerDisplay(a.user_id, a.name)} ({a.user_id})
                        {kind === 'lms_parent' &&
                          a.consent_granted === true && (
                            <CircleCheck
                              role="img"
                              aria-label="보호자 수신 동의"
                              className="ml-auto size-4 shrink-0 text-emerald-700"
                            />
                          )}
                      </span>
                    </option>
                  ))}
                </FormSelect>
              </label>
            }
          />
        </fieldset>
        {kind === 'lms_parent' && (
          <p className="m-0 mt-3 flex items-center gap-2 text-xs text-muted-foreground">
            <CircleCheck
              aria-hidden
              className="size-4 shrink-0 text-emerald-700"
            />
            초록색 체크는 보호자의 이메일 수신 동의를 뜻합니다.
          </p>
        )}
        {kind === 'lms_parent' && selected?.consent_granted === false && (
          <p
            role="note"
            className="m-0 mt-4 rounded-lg bg-(--pb-rejected-bg) px-3 py-2.5 text-[13px] text-(--pb-warning)"
          >
            보호자 전달 동의가 없습니다. 리포트는 만들 수 있지만 학부모에게 보낼
            수는 없습니다.
          </p>
        )}
        <div className="mt-4 flex flex-1 flex-col">
          {report ? (
            <Paper>
              {report.kind === 'lms_parent' ? (
                <ParentReportDocument report={report} />
              ) : (
                <SummaryReportDocument report={report} />
              )}
            </Paper>
          ) : kind === 'lms_parent' &&
            !createdId &&
            selected &&
            overview.data &&
            !noLogs ? (
            <Paper>
              <ParentReportPaper
                period={overview.data.period}
                learner={{
                  ...selected,
                  name: learnerDisplay(selected.user_id, selected.name),
                  progress: selected.progress.map((t) => ({
                    ...t,
                    title: displayTitle(t.title),
                  })),
                }}
              />
            </Paper>
          ) : (
            <Waiting fill>
              {createdId
                ? snapshot.isPending
                  ? '저장한 문서를 불러오는 중입니다.'
                  : '문서는 저장됐습니다. 문서를 열어 내용을 확인해 주십시오.'
                : noLogs
                  ? '선택한 기간에 학습 로그가 없습니다.'
                  : overview.isPending
                    ? '집계를 불러오는 중입니다.'
                    : kind === 'lms_parent' && !selected
                      ? '학습자를 선택하면 보고서를 미리 볼 수 있습니다.'
                      : overview.data && (
                          <div className="w-full rounded-xl bg-background p-6 text-left text-foreground">
                            <h3 className="m-0 text-lg font-semibold">
                              {selected
                                ? learnerDisplay(
                                    selected.user_id,
                                    selected.name,
                                  )
                                : '전체 학습자'}{' '}
                              학습 현황
                            </h3>
                            <p className="mt-2 text-sm text-muted-foreground">
                              {new Date(
                                overview.data.period.from,
                              ).toLocaleDateString('ko-KR', {
                                timeZone: 'Asia/Seoul',
                              })}{' '}
                              –{' '}
                              {new Date(
                                Date.parse(overview.data.period.to) - 1,
                              ).toLocaleDateString('ko-KR', {
                                timeZone: 'Asia/Seoul',
                              })}{' '}
                              ·{' '}
                              {selected
                                ? '개인별 학습 기록'
                                : '학습자 ' +
                                  overview.data.totals.learners +
                                  '명'}
                            </p>
                            <dl className="mt-5 grid grid-cols-2 gap-4">
                              {[
                                [
                                  '학습 로그',
                                  (selected?.events ??
                                    overview.data.totals.logs) + '건',
                                ],
                                [
                                  '영상 조회',
                                  (selected?.video_views ??
                                    overview.data.totals.video_views) + '건',
                                ],
                                [
                                  '퀴즈 제출',
                                  (selected?.quiz_attempts ??
                                    overview.data.totals.quiz_attempts) + '건',
                                ],
                                selected
                                  ? [
                                      '평균 점수',
                                      selected.average_score == null
                                        ? '응시 기록 없음'
                                        : selected.average_score + '점',
                                    ]
                                  : [
                                      '참여 학습자',
                                      overview.data.totals.learners + '명',
                                    ],
                              ].map(([label, value]) => (
                                <div key={label}>
                                  <dt className="text-xs text-muted-foreground">
                                    {label}
                                  </dt>
                                  <dd className="m-0 mt-1 text-xl font-semibold">
                                    {value}
                                  </dd>
                                </div>
                              ))}
                            </dl>
                          </div>
                        )}
            </Waiting>
          )}
        </div>
        {error && (
          <p role="alert" className="mt-4 text-sm text-destructive">
            {error.message}
          </p>
        )}

        {overview.isError && !createdId && (
          <Button
            variant="outline"
            disabled={overview.isFetching}
            onClick={() => void overview.refetch()}
          >
            집계 다시 불러오기
          </Button>
        )}
      </div>
    </WorkspaceDialog>
  );
}
