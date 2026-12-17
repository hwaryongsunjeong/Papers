'use client';
// 정형 문서 만들기 대화상자(기획서 v8): 통합본(대표 보고용)·학부모용 리포트. 만든 문서는 바로 확정되고 수정할 수 없다.
import { useState } from 'react';
import {
  Button,
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  Input,
} from '@/components/ui';

import type {
  LearnerDetails,
  LearnerSummary,
  LearningOverview,
} from '../schemas/learning';
import { ACTIVITY_NAMES, num, type LearningCalendar } from '../utils/format';
import type { LearningDocumentRequest } from '../api/documents';
import { ReportPreview } from './ReportPreview';

type Create = {
  pending: boolean;
  create: (request: LearningDocumentRequest, done: () => void) => void;
};

export function SummaryDialog({
  open,
  onOpenChange,
  range,
  scope,
  logs,
  action,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  range: string;
  scope: string;
  /** 범위 안 학습 로그 수. 0이면 만들 수 없다 */
  logs: number;
  action: Create;
}) {
  const rows: [string, string][] = [
    ['기간', range],
    ['범위', scope],
    ['학습 로그', `${num(logs)}건`],
    [
      '담기는 내용',
      '핵심 지표 · 주차별 활동 · 완료 요인 · 완료율 · 강의별 활동 · 핵심 발견',
    ],
    ['학부모 이메일', '포함하지 않아요'],
  ];
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-[min(560px,calc(100vw-24px))] break-keep">
        <DialogHeader>
          <DialogTitle>통합본 문서 만들기</DialogTitle>
          <DialogDescription>
            현재 필터 범위로 대표 보고용 통합본을 만들어요. 만든 문서는 바로
            확정되고 수정할 수 없어요.
          </DialogDescription>
        </DialogHeader>
        <dl className="grid rounded-[10px] border border-border">
          {rows.map(([k, v]) => (
            <div
              key={k}
              className="grid grid-cols-[100px_minmax(0,1fr)] gap-3 px-3 py-2.5 text-[13px] [&+&]:border-t [&+&]:border-border"
            >
              <dt className="text-muted-foreground">{k}</dt>
              <dd className="font-semibold">{v}</dd>
            </div>
          ))}
        </dl>
        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            취소
          </Button>
          <Button
            disabled={action.pending || !logs}
            onClick={() =>
              action.create({ kind: 'lms_summary', range, scope }, () =>
                onOpenChange(false),
              )
            }
          >
            {action.pending ? '만드는 중…' : '통합본 만들기'}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

export function ParentReportDialog({
  open,
  onOpenChange,
  initial,
  overview,
  learners,
  search,
  details,
  cal,
  action,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** 열 때 미리 골라 둘 학습자 */
  initial: string | null;
  overview: LearningOverview;
  learners: readonly LearnerSummary[];
  search: (q: string) => readonly LearnerSummary[];
  details: LearnerDetails | undefined;
  cal: LearningCalendar;
  action: Create;
}) {
  const [q, setQ] = useState('');
  // 실패해도 고른 학습자는 그대로 둔다(성공하거나 닫을 때만 초기화)
  const [pickedId, setPickedId] = useState<string | null>(initial);
  const picked = learners.find((a) => a.id === pickedId) ?? null;
  const list = search(q).slice(0, 6);
  if (picked && !list.some((a) => a.id === picked.id)) list.unshift(picked);
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[calc(100dvh-24px)] max-w-[min(560px,calc(100vw-24px))] overflow-auto break-keep">
        <DialogHeader>
          <DialogTitle>학부모용 문서 만들기</DialogTitle>
          <DialogDescription>
            학습자를 골라 학습 리포트를 미리 보고 만들어요. 로그 원본 값(log_id,
            기기 등)은 넣지 않아요.
          </DialogDescription>
        </DialogHeader>
        <Input
          type="search"
          value={q}
          onChange={(e) => setQ(e.target.value)}
          placeholder="학습자 ID 검색"
          aria-label="학습자 ID 검색"
          autoComplete="off"
          className="h-10 text-base md:text-base"
        />
        <div className="grid max-h-60 gap-1 overflow-auto">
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
        {picked && (
          <ReportPreview
            a={picked}
            overview={overview}
            weekEvents={details?.learners[picked.id]?.weekEvents}
            cal={cal}
          />
        )}
        {picked && !picked.consent ? (
          <p
            role="note"
            className="rounded-lg bg-(--pb-rejected-bg) px-3 py-2.5 text-[13px] text-(--pb-warning)"
          >
            보호자 전달 동의가 없어요. 리포트는 만들 수 있지만 학부모에게 보낼
            수는 없어요.
          </p>
        ) : (
          <p className="text-[13px] text-muted-foreground">
            학부모 전송 직전에 LMS에서 동의를 다시 확인해요.
          </p>
        )}
        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            취소
          </Button>
          <Button
            disabled={!picked || action.pending}
            onClick={() =>
              picked &&
              action.create(
                {
                  kind: 'lms_parent',
                  learnerId: picked.id,
                  consent: picked.consent,
                },
                () => onOpenChange(false),
              )
            }
          >
            {action.pending ? '만드는 중…' : '리포트 만들기'}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
