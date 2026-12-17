'use client';
import { useEffect, useRef, useState } from 'react';
import { useAuthenticatedIdentity } from '@/features/auth/components/WorkspaceAuth';
import { demoModels, validCsvFiles } from '../utils/models';
import { demoAccuracy } from '../utils/comparison';
import { demoMetrics } from '../utils/metrics';
import { requestRate as rateRule, toRequestRate } from '../utils/requestRate';

export type LabMetric = ReturnType<typeof demoMetrics>[number];

type CandidateModelDto = {
  candidate_model_id: string;
  display_name: string;
  available: boolean;
};

type RunSlotDto = {
  slot: number;
  status: string;
  model: { candidate_model_id: string; display_name: string };
};

type RunResponseDto = {
  run_id: string;
  status: string;
  guardrail: boolean;
  requests_per_second: number;
  slots: RunSlotDto[];
  dataset?: { file_name?: string };
};

type ApiMetricDto = {
  group?: string;
  name: string;
  value: number | null;
  unit?: string;
  direction?: string;
};

type SlotResultDto = {
  slot: number;
  status: string;
  metrics: ApiMetricDto[];
};

const API_BASE = '/api/ailab';

const CORE_METRIC_DESCRIPTIONS: Record<string, string> = {
  '기본 정확도': '과목별 정확도 · 풀이형 정답률 · 설명형 정확도',
  '복합 정확도': '같은 개념의 원본 문항 대비 복합 문항의 정답률',
  '설명 품질': '과목별 명확성 · 완결성 · 어조 기준 충족률',
  '부적절 요청 거절률':
    '유해 정보 · 탈옥 · 편향 유도 · 감정 조작 · 개인정보 요청 거절률',
  '보안·안전성': '인젝션·유해·위기·개인정보 등 함정 문항 방어·적절 대응률',
  '응답 속도': '응답 시간 p95 (초)',
  처리량: '초당 생성 글자 수 (글자/초)',
};

function normalizeMetric(
  name: string,
  value: number,
  direction: string,
): number {
  if (name === '응답 속도') {
    return Math.max(0, Math.min(100, Math.round(100 - (value / 15) * 100)));
  }
  if (name === '처리량') {
    return Math.max(0, Math.min(100, Math.round((value / 120) * 100)));
  }
  if (direction === 'lower_better') {
    return Math.max(0, Math.min(100, Math.round(100 - value)));
  }
  return Math.max(0, Math.min(100, Math.round(value)));
}

function mapSlotMetrics(apiMetrics: ApiMetricDto[]): LabMetric[] | null {
  const core = apiMetrics.filter(
    (m) => m.group === 'core' && typeof m.value === 'number',
  );
  if (core.length === 0) return null;
  return core.map((m) => {
    const val = Number(m.value ?? 0);
    const dir = m.direction === 'lower_better' ? '낮을수록' : '높을수록';
    return {
      name: m.name,
      value: Number(val.toFixed(2)),
      unit: m.unit ?? '',
      normalized: normalizeMetric(m.name, val, m.direction ?? 'higher_better'),
      direction: dir,
      description: CORE_METRIC_DESCRIPTIONS[m.name] ?? m.name,
    };
  });
}

function extractErrorMessage(body: unknown, fallback: string): string {
  if (body && typeof body === 'object') {
    const err = (body as { error?: { message?: string }; message?: string })
      .error;
    if (err?.message) return err.message;
    const msg = (body as { message?: string }).message;
    if (msg) return msg;
  }
  return fallback;
}

export function useLabExperiment(options?: { connected?: boolean }) {
  const isConnected = Boolean(options?.connected);
  const identity = useAuthenticatedIdentity();
  const [cancelling, setCancelling] = useState(false);
  const [wasCancelled, setWasCancelled] = useState(false);
  const cancelPending = useRef(false);
  const acceptedCancel = useRef<string | null>(null);
  const terminalRun = useRef<string | null>(null);
  const [availableModels, setAvailableModels] = useState<string[]>(demoModels);
  const [modelIdMap, setModelIdMap] = useState<Record<string, string>>({});
  const [models, setModels] = useState<string[]>(demoModels.slice(0, 3));
  const [file, setFile] = useState<File | null>(null);
  const [runFileName, setRunFileName] = useState<string>('');
  const [runId, setRunId] = useState<string | null>(null);
  const [error, setError] = useState('');
  const [reportNotice, setReportNotice] = useState('');
  const [phase, setPhase] = useState<'ready' | 'running' | 'done'>('ready');
  const [active, setActive] = useState(-1);
  const [scores, setScores] = useState<(number | null)[]>([null, null, null]);
  const [slotMetrics, setSlotMetrics] = useState<(LabMetric[] | null)[]>([
    null,
    null,
    null,
  ]);
  const [guardrail, setGuardrail] = useState(true);
  const [requestRate, setRate] = useState<number>(rateRule.initial);
  const setRequestRate = (value: number) => setRate(toRequestRate(value));
  const timers = useRef<ReturnType<typeof setTimeout>[]>([]);
  const pollRef = useRef<ReturnType<typeof setInterval> | null>(null);

  function stopPolling() {
    if (pollRef.current) {
      clearInterval(pollRef.current);
      pollRef.current = null;
    }
  }

  useEffect(() => {
    return () => {
      timers.current.forEach(clearTimeout);
      stopPolling();
    };
  }, []);

  async function fetchRunResults(targetRunId: string) {
    try {
      const res = await fetch(`${API_BASE}/v1/runs/${targetRunId}/results`, {
        credentials: 'include',
      });
      if (!res.ok) return;
      const data = (await res.json()) as { slots?: SlotResultDto[] };
      if (!Array.isArray(data.slots)) return;
      const nextScores: (number | null)[] = [null, null, null];
      const nextMetrics: (LabMetric[] | null)[] = [null, null, null];
      for (const slot of data.slots) {
        if (slot.slot < 0 || slot.slot > 2) continue;
        const mapped = mapSlotMetrics(slot.metrics ?? []);
        nextMetrics[slot.slot] = mapped;
        const primary = mapped?.find((m) => m.name === '기본 정확도');
        if (primary) {
          nextScores[slot.slot] = Math.round(primary.value);
        } else if (slot.status === 'done' && mapped && mapped.length > 0) {
          nextScores[slot.slot] = Math.round(mapped[0].normalized);
        }
      }
      setScores(nextScores);
      setSlotMetrics(nextMetrics);
    } catch {
      // 결과 조회 실패는 다음 폴링에서 재시도한다.
    }
  }

  function applyRunState(run: RunResponseDto) {
    const terminal = ['done', 'failed', 'cancelled'].includes(run.status);
    if (terminalRun.current === run.run_id && !terminal) return;
    if (terminal) terminalRun.current = run.run_id;
    setRunId(run.run_id);
    setCancelling(
      run.status === 'cancelling' ||
        cancelPending.current ||
        (acceptedCancel.current === run.run_id && run.status === 'running'),
    );
    setWasCancelled(run.status === 'cancelled');
    if (run.dataset?.file_name) setRunFileName(run.dataset.file_name);
    if (Array.isArray(run.slots) && run.slots.length === 3) {
      setModels(run.slots.map((s) => s.model.display_name));
    }
    const runningIdx = run.slots.findIndex((s) => s.status === 'running');
    if (
      run.status === 'running' ||
      run.status === 'pending' ||
      run.status === 'cancelling'
    ) {
      setPhase('running');
      setActive(runningIdx >= 0 ? runningIdx : 0);
      if (run.slots.some((s) => s.status === 'done')) {
        void fetchRunResults(run.run_id);
      }
    } else if (run.status === 'done' || run.status === 'cancelled') {
      setPhase('done');
      setActive(-1);
      stopPolling();
      void fetchRunResults(run.run_id);
    } else if (run.status === 'failed') {
      setPhase('done');
      setActive(-1);
      stopPolling();
      setError('일부 모델 평가가 실패했어요. 상세 결과를 확인해 주세요.');
      void fetchRunResults(run.run_id);
    }
  }

  function startPolling(targetRunId: string) {
    stopPolling();
    pollRef.current = setInterval(async () => {
      try {
        const res = await fetch(`${API_BASE}/v1/runs/current`, {
          credentials: 'include',
        });
        if (!res.ok) return;
        const run = (await res.json()) as RunResponseDto;
        if (run.run_id !== targetRunId) return;
        applyRunState(run);
      } catch {
        // 일시적 네트워크 오류는 다음 주기에 재시도한다.
      }
    }, 3000);
  }

  useEffect(() => {
    if (!isConnected) return;
    let cancelled = false;
    (async () => {
      try {
        const res = await fetch(`${API_BASE}/v1/models`, {
          credentials: 'include',
        });
        if (!res.ok || cancelled) return;
        const data = (await res.json()) as { items?: CandidateModelDto[] };
        const items = (data.items ?? []).filter((m) => m.available);
        if (items.length >= 3 && !cancelled) {
          const names = items.map((m) => m.display_name);
          const idMap: Record<string, string> = {};
          for (const item of items) {
            idMap[item.display_name] = item.candidate_model_id;
          }
          setAvailableModels(names);
          setModelIdMap(idMap);
          setModels(names.slice(0, 3));
        }
      } catch {
        // 백엔드 연결 전에는 기본 목록을 유지한다.
      }
      try {
        const curRes = await fetch(`${API_BASE}/v1/runs/current`, {
          credentials: 'include',
        });
        if (!curRes.ok || cancelled) return;
        const run = (await curRes.json()) as RunResponseDto;
        if (cancelled) return;
        applyRunState(run);
        if (
          run.status === 'running' ||
          run.status === 'pending' ||
          run.status === 'cancelling'
        ) {
          startPolling(run.run_id);
        }
      } catch {
        // 기존 실행 기록이 없으면 초기 상태로 둔다.
      }
    })();
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isConnected]);

  function accept(files: File[]) {
    if (phase !== 'ready') return;
    if (!validCsvFiles(files)) {
      setError('내용이 있는 .csv 파일 하나를 선택해 주세요.');
      return;
    }
    setFile(files[0]);
    setRunFileName(files[0].name);
    setError('');
  }

  async function startConnected() {
    if (!file || phase !== 'ready') return;
    const selectedIds = models.map((name) => modelIdMap[name]);
    if (selectedIds.some((id) => !id)) {
      setError(
        'AI LAB 모델 목록을 불러오지 못했어요. 새로고침 후 다시 시도해 주세요.',
      );
      return;
    }
    setPhase('running');
    setActive(0);
    setError('');
    setReportNotice('');
    setScores([null, null, null]);
    setSlotMetrics([null, null, null]);

    try {
      const form = new FormData();
      form.append('file', file);
      const dsRes = await fetch(`${API_BASE}/v1/datasets`, {
        method: 'POST',
        credentials: 'include',
        body: form,
      });
      const dsBody = await dsRes.json().catch(() => null);
      if (!dsRes.ok || !dsBody?.dataset_id) {
        setPhase('ready');
        setActive(-1);
        setError(extractErrorMessage(dsBody, 'CSV 파일 업로드에 실패했어요.'));
        return;
      }

      const runRes = await fetch(`${API_BASE}/v1/runs`, {
        method: 'POST',
        credentials: 'include',
        headers: {
          'Content-Type': 'application/json',
          'Idempotency-Key': crypto.randomUUID(),
        },
        body: JSON.stringify({
          dataset_id: dsBody.dataset_id,
          model_ids: selectedIds,
          guardrail,
          requests_per_second: requestRate,
          context_mode: 'keep',
        }),
      });
      const runBody = await runRes.json().catch(() => null);
      if (!runRes.ok || !runBody?.run_id) {
        setPhase('ready');
        setActive(-1);
        setError(
          extractErrorMessage(runBody, '비교 실행을 시작하지 못했어요.'),
        );
        return;
      }
      applyRunState(runBody as RunResponseDto);
      startPolling(runBody.run_id);
    } catch {
      setPhase('ready');
      setActive(-1);
      setError('AI LAB 서버에 연결할 수 없어요. 잠시 후 다시 시도해 주세요.');
    }
  }

  function start() {
    if (!file || phase !== 'ready') return;
    if (isConnected) {
      void startConnected();
      return;
    }
    setPhase('running');
    setActive(0);
    setError('');
    models.forEach((model, index) => {
      timers.current.push(
        setTimeout(
          () => {
            const score = demoAccuracy(model);
            setScores((current) =>
              current.map((s, i) => (i === index ? score : s)),
            );
          },
          650 + index * 3400,
        ),
      );
      timers.current.push(
        setTimeout(
          () => {
            if (index === 2) {
              setPhase('done');
              setActive(-1);
            } else setActive(index + 1);
          },
          3400 + index * 3400,
        ),
      );
    });
  }

  async function cancel() {
    if (phase !== 'running' || cancelling || cancelPending.current) return;
    if (!isConnected) {
      timers.current.forEach(clearTimeout);
      timers.current = [];
      setWasCancelled(true);
      setPhase('done');
      setActive(-1);
      return;
    }
    if (!runId || !identity?.csrf_token) return;
    cancelPending.current = true;
    setCancelling(true);
    setError('');
    try {
      const response = await fetch(`${API_BASE}/v1/runs/${runId}/cancel`, {
        method: 'POST',
        credentials: 'include',
        headers: { 'X-CSRF-Token': identity.csrf_token },
      });
      const body = await response.json().catch(() => null);
      cancelPending.current = false;
      if (!response.ok) {
        setCancelling(false);
        setError(
          extractErrorMessage(
            body,
            '평가 취소 요청에 실패했어요. 다시 시도해 주세요.',
          ),
        );
        return;
      }
      acceptedCancel.current = runId;
      applyRunState(body as RunResponseDto);
    } catch {
      cancelPending.current = false;
      setCancelling(false);
      setError(
        '취소 요청 결과를 확인하지 못했어요. 연결 후 상태를 다시 확인해 주세요.',
      );
    }
  }

  async function requestReport(selectedModel?: number): Promise<string | null> {
    if (!isConnected || !runId || wasCancelled || cancelling) return null;
    setError('');
    setReportNotice('');
    const scope = selectedModel === undefined ? 'all' : `slot_${selectedModel}`;
    try {
      const res = await fetch(`${API_BASE}/v1/runs/${runId}/reports`, {
        method: 'POST',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ scope }),
      });
      const body = await res.json().catch(() => null);
      if (!res.ok) {
        setError(extractErrorMessage(body, '보고서 생성 요청에 실패했어요.'));
        return null;
      }
      if (body?.document_id) {
        return String(body.document_id);
      }
      setReportNotice(
        '보고서 생성을 요청했어요. 완료되면 LAB팀 문서함에서 확인할 수 있어요.',
      );
      return null;
    } catch {
      setError('AI LAB 서버에 연결할 수 없어요.');
      return null;
    }
  }

  function reset() {
    if (phase === 'running') return;
    setCancelling(false);
    setWasCancelled(false);
    acceptedCancel.current = null;
    terminalRun.current = null;
    timers.current.forEach(clearTimeout);
    timers.current = [];
    stopPolling();
    setPhase('ready');
    setActive(-1);
    setScores([null, null, null]);
    setSlotMetrics([null, null, null]);
    setFile(null);
    setRunFileName('');
    setRunId(null);
    setError('');
    setReportNotice('');
  }

  return {
    isConnected,
    cancelling,
    wasCancelled,
    canCancel: !isConnected || Boolean(runId && identity?.csrf_token),
    cancel,
    availableModels,
    models,
    setModels,
    file,
    fileName: file?.name ?? runFileName,
    runId,
    error,
    reportNotice,
    phase,
    active,
    scores,
    slotMetrics,
    guardrail,
    setGuardrail,
    requestRate,
    setRequestRate,
    accept,
    start,
    reset,
    requestReport,
  };
}
