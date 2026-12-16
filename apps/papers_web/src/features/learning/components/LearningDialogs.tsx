'use client';
// 정형 문서 만들기 대화상자(기획서 v8): 통합본(대표 보고용)·학부모용 리포트.
// 만들 문서를 그대로 미리 보여 주고, 만들면 칸반 확정 열에 들어가며 수정할 수 없다(과목 분석 리포트와 같은 흐름).
import { useMemo, useState, type ReactNode } from 'react';
import { FileCheck2, Info } from 'lucide-react';
import { Button, Input } from '@/components/ui';
import { WorkspaceDialog } from '@/features/workspace/components/WorkspaceDialog';
import type {
  LearnerDetails,
  LearnerSummary,
  LearningOverview,
} from '../schemas/learning';
import { useCreateLearningReport } from '../hooks/useLearningActions';
import { ACTIVITY_NAMES, num, type LearningCalendar } from '../utils/format';
import { buildParentReport, type SummaryReport } from '../utils/reports';
import { ParentReportDocument } from './ParentReportDocument';
import { SummaryReportDocument } from './SummaryReportDocument';

/** 미리보기 종이: 담당자 과목 분석 리포트 미리보기와 같은 모양 */
function Paper({ children }: { children: ReactNode }) {
  return (
    <div className="rounded-xl bg-[#f4f4f6] p-2 sm:p-5">
      <div className="mx-auto max-w-[820px] rounded-lg bg-white px-5 py-6 shadow-[0_1px_3px_rgba(0,0,0,0.06)] sm:px-8 sm:py-8">
        {children}
      </div>
    </div>
  );
}

function Waiting({ children }: { children: ReactNode }) {
  return (
    <p className="m-0 rounded-xl bg-[#f7f7f9] p-4 text-sm text-muted-foreground">
      {children}
    </p>
  );
}

function Footer({
  note,
  onClose,
  children,
}: {
  note: string;
  onClose: () => void;
  children: ReactNode;
}) {
  return (
    <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
      <p className="m-0 flex items-center gap-1.5 text-xs text-muted-foreground">
        <Info size={13} aria-hidden />
        {note}
      </p>
      <div className="flex gap-2">
        <Button variant="outline" onClick={onClose}>
          닫기
        </Button>
        {children}
      </div>
    </div>
  );
}

export function SummaryDialog({
  open,
  onOpenChange,
  logs,
  loading,
  blocked,
  report: built,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** 범위 안 학습 로그 수. 0이면 만들 수 없다 */
  logs: number;
  /** 학습자 상세 기록을 아직 받는 중이면 true(통합본 학습자별 표에 필요) */
  loading: boolean;
  /** 만들기를 누를 때 다시 확인한 결과(범위에 로그가 없으면 true) */
  blocked: () => boolean;
  /** 대시보드 화면 데이터로 만든 스냅샷. 만들면 이 값이 그대로 저장된다 */
  report: SummaryReport | null;
}) {
  const create = useCreateLearningReport();
  const report = logs ? built : null;
  return (
    <WorkspaceDialog
      open={open}
      onOpenChange={onOpenChange}
      title="통합본 문서 미리보기"
      className="break-keep sm:max-w-[920px]"
    >
      <div className="mt-4">
        {report ? (
          <Paper>
            <SummaryReportDocument report={report} />
          </Paper>
        ) : loading ? (
          <Waiting>학습자 기록을 불러오고 있어요…</Waiting>
        ) : (
          <Waiting>
            선택한 범위에 학습 로그가 없어 통합본을 만들 수 없어요.
          </Waiting>
        )}
      </div>
      <Footer
        note={`학습 로그 ${num(logs)}건 · 만들면 칸반 확정 열에 바로 들어가고, 수정할 수 없어요. 학부모 이메일은 담지 않아요.`}
        onClose={() => onOpenChange(false)}
      >
        <Button
          disabled={!report}
          onClick={() => report && !blocked() && create(report)}
        >
          <FileCheck2 size={15} aria-hidden />
          통합본 만들기
        </Button>
      </Footer>
    </WorkspaceDialog>
  );
}

export function ParentReportDialog({
  open,
  onOpenChange,
  initial,
  overview,
  learners,
  details,
  search,
  cal,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** 열 때 미리 골라 둘 학습자 */
  initial: string | null;
  overview: LearningOverview;
  learners: readonly LearnerSummary[];
  /** 학습자 상세 기록(퀴즈 점수). 아직 받는 중이면 undefined */
  details: LearnerDetails | undefined;
  search: (q: string) => readonly LearnerSummary[];
  cal: LearningCalendar;
}) {
  const create = useCreateLearningReport();
  const [q, setQ] = useState('');
  // 실패해도 고른 학습자는 그대로 둔다(성공하거나 닫을 때만 초기화)
  const [pickedId, setPickedId] = useState<string | null>(initial);
  const picked = learners.find((a) => a.id === pickedId) ?? null;
  // 고른 학습자가 검색 결과에 없으면 맨 앞에 붙인다
  const found = search(q).slice(0, 6);
  const list =
    picked && !found.some((a) => a.id === picked.id)
      ? [picked, ...found]
      : found;
  // 고를 때마다 대시보드 데이터(학습자 요약·상세)로 스냅샷을 만든다.
  // 의존값은 상태·props 그대로 둔다(과목 분석 리포트 미리보기와 같은 방식)
  const report = useMemo(() => {
    const learner = learners.find((x) => x.id === pickedId);
    return open && learner && details
      ? buildParentReport({ overview, learner, details, cal })
      : null;
  }, [open, pickedId, learners, details, overview, cal]);
  return (
    <WorkspaceDialog
      open={open}
      onOpenChange={onOpenChange}
      title="학부모용 문서 미리보기"
      className="break-keep sm:max-w-[920px]"
    >
      <p className="m-0 mt-1 text-[13px] text-muted-foreground">
        학습자를 골라 학습 리포트를 미리 보고 만들어요. 로그 원본 값(log_id,
        기기 등)은 넣지 않아요.
      </p>
      <div className="mt-4 grid gap-4 md:grid-cols-[280px_minmax(0,1fr)] md:items-start">
        <div className="grid gap-2">
          <Input
            type="search"
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="학습자 ID 검색"
            aria-label="학습자 ID 검색"
            autoComplete="off"
            className="h-10 text-base md:text-base"
          />
          <div className="grid max-h-60 gap-1 overflow-auto md:max-h-[60vh]">
            {list.length ? (
              list.map((a) => (
                <button
                  key={a.id}
                  type="button"
                  aria-pressed={a.id === pickedId}
                  onClick={() => setPickedId(a.id)}
                  className="flex min-h-11 items-center justify-between gap-2.5 rounded-lg border border-border bg-card px-2.5 py-1.5 text-left text-[13px] aria-pressed:border-primary aria-pressed:bg-accent"
                >
                  <span>
                    <b>{a.id}</b>
                    {!a.consent && (
                      <span className="ml-1.5 rounded bg-(--pb-rejected-bg) px-1.5 py-0.5 text-[11px] font-semibold text-(--pb-warning)">
                        동의 없음
                      </span>
                    )}
                    <small className="block text-xs text-muted-foreground">
                      활동 {ACTIVITY_NAMES[a.activity] ?? '–'} · 이벤트{' '}
                      {num(a.events)} · 완료 {num(a.completed)}/{num(a.started)}
                    </small>
                  </span>
                  <small className="text-xs text-muted-foreground">
                    {cal.dayLabel(a.firstDay).slice(5)} ~{' '}
                    {cal.dayLabel(a.lastDay).slice(5)}
                  </small>
                </button>
              ))
            ) : (
              <p className="text-[13px] text-muted-foreground">
                찾는 학습자가 없어요.
              </p>
            )}
          </div>
        </div>
        <div className="grid min-w-0 gap-3">
          {picked && !picked.consent && (
            <p
              role="note"
              className="m-0 rounded-lg bg-(--pb-rejected-bg) px-3 py-2.5 text-[13px] text-(--pb-warning)"
            >
              보호자 전달 동의가 없어요. 리포트는 만들 수 있지만 학부모에게 보낼
              수는 없어요.
            </p>
          )}
          {report ? (
            <Paper>
              <ParentReportDocument report={report} />
            </Paper>
          ) : picked && !details ? (
            <Waiting>학습자 기록을 불러오고 있어요…</Waiting>
          ) : (
            <Waiting>학습자를 고르면 리포트를 미리 보여 드려요.</Waiting>
          )}
        </div>
      </div>
      <Footer
        note="만들면 칸반 확정 열에 바로 들어가고, 수정할 수 없어요. 학부모 전송 직전에 LMS에서 동의를 다시 확인해요."
        onClose={() => onOpenChange(false)}
      >
        <Button disabled={!report} onClick={() => report && create(report)}>
          <FileCheck2 size={15} aria-hidden />
          리포트 만들기
        </Button>
      </Footer>
    </WorkspaceDialog>
  );
}
