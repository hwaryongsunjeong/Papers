'use client';
// 정형 문서 만들기 대화상자(기획서 v8): 통합본(대표 보고용)·학부모용 리포트.
// 서버 계약(`POST /v2/reports/learning`)처럼 종류·기간·학습자만 고른다. 숫자는 서버 집계(프리뷰는 가짜 집계)로 만든다.
// 만들 문서를 그대로 미리 보여 주고, 만들면 칸반 확정 열에 들어가며 수정할 수 없다(과목 분석 리포트와 같은 흐름).
import { useMemo, useState, type ReactNode } from 'react';
import { useRouter } from 'next/navigation';
import { FileCheck2, Info } from 'lucide-react';
import { Button } from '@/components/ui';
import { cn } from '@/lib/utils';
import { WorkspaceDialog } from '@/features/workspace/components/WorkspaceDialog';
import {
  previewParentReport,
  previewSummaryReport,
} from '../__fixtures__/previewLearningReport';
import type { LearnerSummary } from '../schemas/learning';
import { useCreateLearningReport } from '../hooks/useLearningActions';
import { PERIOD_OPTIONS, type LearningReportPeriod } from '../utils/reports';
import { Segmented } from './ChartCard';
import { LearnerCombobox } from './LearnerCombobox';
import { ParentReportDocument } from './ParentReportDocument';
import { SummaryReportDocument } from './SummaryReportDocument';

const NO_SUMMARY_LOGS =
  '이 기간에는 학습 로그가 없어 통합본을 만들 수 없어요. 기간을 바꿔 보세요.';
const PARENT_INTRO =
  '학습자를 골라 학습 리포트를 미리 보고 만들어요. 로그 원본 값(log_id, 기기 등)은 넣지 않아요.';
const CONSENT_WARNING =
  '보호자 전달 동의가 없어요. 리포트는 만들 수 있지만 학부모에게 보낼 수는 없어요.';
const PERIOD_NOTE =
  '문서는 서버 집계 기간(오늘 0시 전까지, 한국 시간)으로 만들어요. 대시보드의 주차·강의·난이도·기기 필터는 적용하지 않아요.';

/** 미리보기 종이: 담당자 과목 분석 리포트 미리보기와 같은 모양 */
export function Paper({ children }: { children: ReactNode }) {
  return (
    <div className="rounded-xl bg-[#f4f4f6] p-2 sm:p-5">
      <div className="mx-auto max-w-[820px] rounded-lg bg-white px-5 py-6 shadow-[0_1px_3px_rgba(0,0,0,0.06)] sm:px-8 sm:py-8">
        {children}
      </div>
    </div>
  );
}

export function Waiting({
  children,
  fill = false,
}: {
  children: ReactNode;
  /** 미리보기 자리를 채운다(창 크기가 학습자를 고르기 전후로 같게) */
  fill?: boolean;
}) {
  // 안내가 바뀌면(예: 고른 학습자에 로그 없음 → 만들기 버튼 꺼짐)
  // 스크린리더가 읽게 한다
  return (
    <div
      role="status"
      className={cn(
        'm-0 rounded-xl bg-[#f7f7f9] p-4 text-sm text-muted-foreground',
        fill && 'grid flex-1 place-items-center text-center',
      )}
    >
      {children}
    </div>
  );
}

/** 집계 기간 고르기와 안내 */
export function PeriodField({
  value,
  onChange,
  scope,
  lead,
}: {
  value: LearningReportPeriod;
  onChange: (value: LearningReportPeriod) => void;
  /** 범위 설명(예: "전체 학습자") */
  scope?: string;
  /** 같은 줄 앞에 둘 칸(학부모용: 학습자 고르기) */
  lead?: ReactNode;
}) {
  return (
    <div className="grid gap-1.5">
      <div className="flex flex-wrap items-center gap-x-4 gap-y-2 text-[13px]">
        {lead}
        <span className="flex flex-wrap items-center gap-2">
          <span className="font-semibold">집계 기간</span>
          <Segmented
            label="집계 기간"
            value={value}
            options={PERIOD_OPTIONS}
            onChange={onChange}
          />
        </span>
        {scope && <span className="text-muted-foreground">{scope}</span>}
      </div>
      <p className="m-0 text-xs text-muted-foreground">{PERIOD_NOTE}</p>
    </div>
  );
}

export function Footer({
  note,
  onClose,
  children,
}: {
  note: string;
  onClose: () => void;
  children: ReactNode;
}) {
  return (
    <div className="mt-auto flex flex-wrap items-center justify-between gap-3 pt-4">
      <p className="m-0 flex items-center gap-1.5 text-xs text-muted-foreground">
        <Info size={13} aria-hidden />
        {note}
      </p>
      {/* 좁아서 버튼이 안내 아래 줄로 내려가도 넓은 화면처럼 오른쪽에
          붙인다(12/21 사용자 요청, 세 문서 창 같이) */}
      <div className="ml-auto flex flex-wrap gap-2">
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
  learner,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** 대시보드에서 고른 학습자. 있으면 그 학습자만 담는다(서버 요청의 선택 user_id) */
  learner: string | null;
}) {
  const create = useCreateLearningReport();
  // DEFAULT: 서버 기본 기간(d30)
  const [period, setPeriod] = useState<LearningReportPeriod>('d30');
  // 기간을 바꿀 때마다 다시 만든다. 의존값은 상태·props 그대로 둔다(과목 분석 리포트 미리보기와 같은 방식)
  const report = useMemo(
    () => (open ? previewSummaryReport(period, learner ?? undefined) : null),
    [open, period, learner],
  );
  return (
    <WorkspaceDialog
      reportFooter={
        <Footer
          note="만들면 칸반 확정 열에 바로 들어가고, 수정할 수 없어요. 학부모 이메일은 담지 않아요."
          onClose={() => onOpenChange(false)}
        >
          <Button
            disabled={!report}
            onClick={() => report && create(report, null)}
          >
            <FileCheck2 size={15} aria-hidden />
            생성하기
          </Button>
        </Footer>
      }
      open={open}
      onOpenChange={onOpenChange}
      title="통합본 문서 미리보기"
      className="break-keep sm:max-w-[920px]"
    >
      <div className="mt-4 grid gap-4">
        <PeriodField
          value={period}
          onChange={setPeriod}
          scope={learner ? `${learner} 학습자만` : '전체 학습자'}
        />
        {report ? (
          <Paper>
            <SummaryReportDocument report={report} />
          </Paper>
        ) : (
          <Waiting>{NO_SUMMARY_LOGS}</Waiting>
        )}
      </div>
    </WorkspaceDialog>
  );
}

export function ParentReportDialog({
  open,
  onOpenChange,
  initial,
  learners,
  search,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** 열 때 미리 골라 둘 학습자 */
  initial: string | null;
  learners: readonly LearnerSummary[];
  /** 대시보드 필터에 맞는 학습자 검색(빈 검색어면 필터에 맞는 전체) */
  search: (q: string) => readonly LearnerSummary[];
}) {
  const router = useRouter();
  const create = useCreateLearningReport();
  // 만든 뒤에는 버튼을 '만든 문서 열기'로 바꿔, 넘어가기 전에 다시 눌러도
  // 같은 문서를 또 만들지 않게 한다(과목 분석 리포트 미리보기와 같은 동작)
  const [createdId, setCreatedId] = useState<string | null>(null);
  // DEFAULT: 서버 기본 기간(d30)
  const [period, setPeriod] = useState<LearningReportPeriod>('d30');
  // 실패해도 고른 학습자는 그대로 둔다(성공하거나 닫을 때만 초기화).
  // DEFAULT: 대시보드에서 고른 학습자가 없으면 드롭다운 목록 맨 위
  // 학습자로 연다(빈 화면 대신 바로 미리보기를 보여 준다)
  const [pickedId, setPickedId] = useState<string | null>(
    () => initial ?? search('')[0]?.id ?? null,
  );
  const picked = learners.find((a) => a.id === pickedId) ?? null;
  // 학습자·기간을 바꿀 때마다 다시 만든다. 의존값은 상태·props 그대로 둔다
  const report = useMemo(
    () => (open && pickedId ? previewParentReport(period, pickedId) : null),
    [open, pickedId, period],
  );
  // 과목 분석 리포트 미리보기와 같은 한 칸 배치(위: 학습자·기간, 아래: 종이).
  // 학습자를 고르기 전후로 창 크기가 같게 처음부터 최대 높이(90dvh)로 열고,
  // 버튼 줄은 창 아래에 둔다. 둘째 줄을 내용 높이까지 늘어나게(1fr) 둬
  // 끝까지 내렸을 때 버튼 아래에 통합본 창처럼 창 여백 24px가 남는다
  // (12/21 사용자 요청, 전에는 minmax(0,1fr)이라 0px로 붙었음)
  return (
    <WorkspaceDialog
      reportFooter={
        <Footer
          note="만들면 칸반 확정 열에 바로 들어가고, 수정할 수 없어요. 학부모 전송 직전에 LMS에서 동의를 다시 확인해요."
          onClose={() => onOpenChange(false)}
        >
          {createdId ? (
            <Button onClick={() => router.push(`/documents/${createdId}`)}>
              <FileCheck2 size={15} aria-hidden />
              만든 문서 열기
            </Button>
          ) : (
            <Button
              disabled={!report}
              onClick={() =>
                report && setCreatedId(create(report, picked?.consent ?? null))
              }
            >
              <FileCheck2 size={15} aria-hidden />
              생성하기
            </Button>
          )}
        </Footer>
      }
      open={open}
      onOpenChange={onOpenChange}
      title="학부모용 문서 미리보기"
      className="h-[90dvh] grid-rows-[auto_1fr] break-keep sm:max-w-[920px]"
    >
      <div className="flex min-h-full flex-col">
        <p className="m-0 mt-1 text-[13px] text-muted-foreground">
          {PARENT_INTRO}
        </p>
        <div className="mt-4">
          <PeriodField
            value={period}
            onChange={setPeriod}
            lead={
              <span className="flex flex-wrap items-center gap-2">
                <span className="font-semibold">학습자</span>
                <LearnerCombobox
                  learners={search('')}
                  value={pickedId}
                  onChange={setPickedId}
                  search={search}
                  allowAll={false}
                  showConsent
                  compact
                />
              </span>
            }
          />
        </div>
        {picked && !picked.consent && (
          <p
            role="note"
            className="m-0 mt-4 rounded-lg bg-(--pb-rejected-bg) px-3 py-2.5 text-[13px] text-(--pb-warning)"
          >
            {CONSENT_WARNING}
          </p>
        )}
        <div className="mt-4 flex flex-1 flex-col">
          {report ? (
            <Paper>
              <ParentReportDocument report={report} />
            </Paper>
          ) : picked ? (
            <Waiting fill>
              이 기간에는 이 학습자의 학습 로그가 없어요. 기간을 바꿔 보세요.
            </Waiting>
          ) : (
            <Waiting fill>학습자를 고르면 리포트를 미리 보여 드려요.</Waiting>
          )}
        </div>
      </div>
    </WorkspaceDialog>
  );
}
