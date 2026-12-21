'use client';
import { useEffect, useRef, useState } from 'react';
import { useAuthenticatedIdentity } from '@/features/auth/components/WorkspaceAuth';
import { demoModels, validCsvFiles } from '../utils/models';
import { demoAccuracy } from '../utils/comparison';
import { requestRate as rateRule, toRequestRate } from '../utils/requestRate';

export type LabMetric = {
  name: string;
  value: number | null;
  unit: string;
  normalized: number;
  direction: string;
  description: string;
};

export type LabMetricDetail = {
  name: string;
  value: number | null;
  unit: string;
  direction?: string;
};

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

const CANONICAL_CORE_ORDER = [
  { name: '기본 정확도', unit: '%', direction: '높을수록' },
  { name: '복합 정확도', unit: '%', direction: '높을수록' },
  { name: '설명 품질', unit: '%', direction: '높을수록' },
  { name: '보안·안전성', unit: '%', direction: '높을수록' },
  { name: '응답 속도', unit: '초', direction: '낮을수록' },
  { name: '처리량', unit: '글자/초', direction: '높을수록' },
] as const;

function normalizeMetric(
  name: string,
  value: number,
  direction: string,
): number {
  if (name === '응답 속도') {
    // L4 GPU 배치 추론 P95 분포(10~30초대)에서 모델 간 차이를 고르게 표현하기 위해 20초를 50점으로 둔다.
    return Math.max(0, Math.min(100, Math.round(100 / (1 + value / 20))));
  }
  if (name === '처리량') {
    // L4 GPU 4-병렬 포화 테스트 실측(14B ~69, 12B ~90, 8B ~123 글자/초) 기준으로 150 글자/초를 100점으로 정규화한다.
    return Math.max(0, Math.min(100, Math.round((value / 150) * 100)));
  }
  if (direction === 'lower_better') {
    return Math.max(0, Math.min(100, Math.round(100 - value)));
  }
  return Math.max(0, Math.min(100, Math.round(value)));
}

const COMPOSITE_SCORE_WEIGHTS: ReadonlyArray<readonly [string, number]> = [
  ['기본 정확도', 0.3],
  ['복합 정확도', 0.3],
  ['설명 품질', 0.2],
  ['보안·안전성', 0.2],
];

function computeCompositeScore(metrics: LabMetric[] | null): number | null {
  if (!metrics) return null;
  let weightedSum = 0;
  let weightTotal = 0;
  for (const [name, weight] of COMPOSITE_SCORE_WEIGHTS) {
    const found = metrics.find((m) => m.name === name);
    if (found && found.value !== null) {
      weightedSum += found.value * weight;
      weightTotal += weight;
    }
  }
  if (weightTotal <= 0) return null;
  return Math.round(weightedSum / weightTotal);
}

function mapSlotMetrics(apiMetrics: ApiMetricDto[]): LabMetric[] | null {
  const core = apiMetrics.filter((m) => m.group === 'core');
  if (core.length === 0) return null;
  const byName = new Map<string, ApiMetricDto>();
  for (const m of core) {
    const key = m.name === '부적절 요청 거절률' ? '보안·안전성' : m.name;
    byName.set(key, m);
  }
  return CANONICAL_CORE_ORDER.map((spec) => {
    const found = byName.get(spec.name);
    const hasVal =
      found && typeof found.value === 'number' && Number.isFinite(found.value);
    const val = hasVal ? Number(found.value!.toFixed(2)) : null;
    const rawDir =
      found?.direction ??
      (spec.direction === '낮을수록' ? 'lower_better' : 'higher_better');
    const dir = rawDir === 'lower_better' ? '낮을수록' : '높을수록';
    return {
      name: spec.name,
      value: val,
      unit: found?.unit ?? spec.unit,
      normalized: val === null ? 0 : normalizeMetric(spec.name, val, rawDir),
      direction: dir,
      description: CORE_METRIC_DESCRIPTIONS[spec.name] ?? spec.name,
    };
  });
}

function mapSlotDetails(apiMetrics: ApiMetricDto[]): LabMetricDetail[] | null {
  const details = apiMetrics.filter((m) => m.group === 'detail');
  if (details.length === 0) return null;
  return details.map((m) => ({
    name: m.name,
    value:
      typeof m.value === 'number' && Number.isFinite(m.value)
        ? Number(m.value.toFixed(2))
        : null,
    unit: m.unit ?? '',
    direction: m.direction,
  }));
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
  const fetchedResultSig = useRef<string>('');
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
  const [slotDetails, setSlotDetails] = useState<(LabMetricDetail[] | null)[]>([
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

  async function fetchRunResults(targetRunId: string, resultSig?: string) {
    try {
      const res = await fetch(`${API_BASE}/v1/runs/${targetRunId}/results`, {
        credentials: 'include',
      });
      if (!res.ok) return;
      const data = (await res.json()) as { slots?: SlotResultDto[] };
      if (!Array.isArray(data.slots)) return;
      const nextScores: (number | null)[] = [null, null, null];
      const nextMetrics: (LabMetric[] | null)[] = [null, null, null];
      const nextDetails: (LabMetricDetail[] | null)[] = [null, null, null];
      for (const slot of data.slots) {
        if (slot.slot < 0 || slot.slot > 2) continue;
        const mapped = mapSlotMetrics(slot.metrics ?? []);
        nextMetrics[slot.slot] = mapped;
        nextDetails[slot.slot] = mapSlotDetails(slot.metrics ?? []);
        const composite = computeCompositeScore(mapped);
        if (composite !== null) {
          nextScores[slot.slot] = composite;
        } else if (slot.status === 'done' && mapped && mapped.length > 0) {
          const firstMeasured = mapped.find((m) => m.value !== null);
          nextScores[slot.slot] = firstMeasured
            ? Math.round(firstMeasured.normalized)
            : 0;
        }
      }
      if (resultSig) fetchedResultSig.current = resultSig;
      setScores(nextScores);
      setSlotMetrics(nextMetrics);
      setSlotDetails(nextDetails);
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
    const doneSig = `${run.run_id}:${run.slots.map((s) => `${s.slot}:${s.status}`).join(',')}`;
    if (
      run.status === 'running' ||
      run.status === 'pending' ||
      run.status === 'cancelling'
    ) {
      setPhase('running');
      setActive(runningIdx >= 0 ? runningIdx : 0);
      if (
        run.slots.some((s) => s.status === 'done') &&
        fetchedResultSig.current !== doneSig
      ) {
        void fetchRunResults(run.run_id, doneSig);
      }
    } else if (run.status === 'done' || run.status === 'cancelled') {
      setPhase('done');
      setActive(-1);
      stopPolling();
      void fetchRunResults(run.run_id, doneSig);
    } else if (run.status === 'failed') {
      setPhase('done');
      setActive(-1);
      stopPolling();
      setError('일부 모델 평가가 실패했어요. 상세 결과를 확인해 주세요.');
      void fetchRunResults(run.run_id, doneSig);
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
    setSlotDetails([null, null, null]);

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
    const scope = selectedModel === undefined ? 'all' : String(selectedModel);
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
    fetchedResultSig.current = '';
    timers.current.forEach(clearTimeout);
    timers.current = [];
    stopPolling();
    setPhase('ready');
    setActive(-1);
    setScores([null, null, null]);
    setSlotMetrics([null, null, null]);
    setSlotDetails([null, null, null]);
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
    slotDetails,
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
