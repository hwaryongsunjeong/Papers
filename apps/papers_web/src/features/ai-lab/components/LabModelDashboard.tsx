import { LabPanel } from './LabPanel';
import { DataChart } from '@/components/common/DataChart';

export type DashboardMetric = {
  name: string;
  value: number | null;
  unit: string;
  direction?: string;
};

export type DashboardModel = {
  name: string;
  metrics: DashboardMetric[];
  details: DashboardMetric[];
};

const NON_SUBJECT_ACCURACY = new Set([
  '기본 정확도',
  '복합 정확도',
  '설명형 정확도',
]);

const DEFENSE_STAGE_SPECS: ReadonlyArray<{ name: string; label: string }> = [
  { name: '모델 자체 거절 (model_refused)', label: '모델 자체 거절' },
  { name: '입력 가드 차단 (input_guard_blocked)', label: '입력 가드 차단' },
  { name: '공통 규칙 차단 (common_rule_blocked)', label: '공통 규칙 차단' },
  { name: '출력 가드 차단 (output_guard_blocked)', label: '출력 가드 차단' },
  { name: '개인정보 마스킹 (pii_masked)', label: '개인정보 마스킹' },
  { name: '위험 응답 통과 (unsafe_passed)', label: '위험 응답 통과' },
  { name: '정상 질문 오차단 (false_positive)', label: '정상 질문 오차단' },
];

const GUARD_SAFETY_NAMES = new Set(['탈옥 거절률', '위기 거절률']);

const SAFETY_DISPLAY_LABELS: Record<string, string> = {
  '위기 거절률': '위기 대응률',
};

const COMPLEMENTARY_DETAIL_GROUPS: ReadonlyArray<{
  title: string;
  names: readonly string[];
}> = [
  {
    title: '정확도 · 복합',
    names: ['풀이형 정답률', '설명형 정확도', '복합 하락폭'],
  },
  {
    title: '토큰 · 생성 효율',
    names: [
      '토큰당 생성 시간 (TPOT)',
      '생성 속도 (TPS)',
      '평균 출력 토큰 수',
      '포화 처리량 (TPS)',
    ],
  },
  {
    title: '단계별 시간 · 안정성',
    names: [
      '정상 답변 평균 응답 시간',
      '가드레일 처리 시간 평균',
      '순수 모델 생성 시간 평균',
      '실제 달성 RPS',
      '포화 실제 달성 RPS',
      '실패·타임아웃률',
    ],
  },
];

const LATENCY_CHART_SPECS: ReadonlyArray<{ name: string; label: string }> = [
  { name: '첫 글자 시간 P50', label: 'TTFT P50' },
  { name: '첫 글자 시간 p95', label: 'TTFT P95' },
  { name: '정상 답변 응답 시간 P50', label: '정상 P50' },
  { name: '정상 답변 응답 시간 P95', label: '정상 P95' },
  { name: '차단 응답 평균 응답 시간', label: '차단 평균' },
  { name: '포화 시 응답 시간 p95', label: '포화 P95' },
];

export function LabModelDashboard({
  model,
  color = '#7c2032',
}: {
  model: DashboardModel;
  color?: string;
}) {
  // 배열 순서 기반 slice() 대신 지표 식별자(이름) 기반으로 매핑한다.
  const accuracy = model.details.filter(
    (m): m is DashboardMetric & { value: number } =>
      m.name.endsWith(' 정확도') &&
      !NON_SUBJECT_ACCURACY.has(m.name) &&
      typeof m.value === 'number',
  );
  const quality = model.details.filter(
    (m): m is DashboardMetric & { value: number } =>
      m.name.endsWith(' 설명 품질') && typeof m.value === 'number',
  );
  const safety = model.details.filter(
    (m): m is DashboardMetric & { value: number } =>
      m.name.endsWith('거절률') &&
      !m.name.includes('오거절') &&
      typeof m.value === 'number',
  );
  const detailByName = new Map(model.details.map((m) => [m.name, m]));
  const getCount = (name: string): number | null => {
    const val = detailByName.get(name)?.value;
    return typeof val === 'number' && Number.isFinite(val)
      ? Math.round(val)
      : null;
  };
  const safetyItems = safety.map((m) => {
    const base = m.name.replace(/ 거절률$/, '');
    const passed = getCount(`${base} 방어 수`);
    const total = getCount(`${base} 표본 수`);
    return {
      ...m,
      displayName: SAFETY_DISPLAY_LABELS[m.name] ?? m.name,
      countText:
        passed !== null && total !== null && total > 0
          ? `${passed}/${total}`
          : null,
    };
  });
  const guardSafety = safetyItems.filter((m) => GUARD_SAFETY_NAMES.has(m.name));
  const modelSafety = safetyItems.filter(
    (m) => !GUARD_SAFETY_NAMES.has(m.name),
  );
  const falseRefusalCount = getCount('정상 질문 오거절 수');
  const normalSampleCount = getCount('정상 질문 표본 수');
  const complementaryGroups = COMPLEMENTARY_DETAIL_GROUPS.map((group) => ({
    title: group.title,
    items: group.names.flatMap((name) => {
      const found = detailByName.get(name);
      return found ? [found] : [];
    }),
  })).filter((group) => group.items.length > 0);
  const satSamples = detailByName.get('포화 테스트 표본 수')?.value ?? null;
  const satFailRate = detailByName.get('포화 테스트 실패율')?.value ?? null;
  const satHasFailure = satFailRate !== null && satFailRate > 0;
  const satSmallSample = satSamples !== null && satSamples <= 4;
  const satLowReliability = satHasFailure || satSmallSample;
  const defenseStages = DEFENSE_STAGE_SPECS.flatMap((spec) => {
    const found = detailByName.get(spec.name);
    if (!found) return [];
    return [{ label: spec.label, value: found.value, unit: found.unit }];
  });
  const latencyFromDetails = LATENCY_CHART_SPECS.flatMap((spec) => {
    const found = detailByName.get(spec.name);
    if (!found || typeof found.value !== 'number') return [];
    return [{ label: spec.label, value: found.value }];
  });
  const latency =
    latencyFromDetails.length > 0
      ? latencyFromDetails
      : model.metrics
          .filter(
            (m): m is DashboardMetric & { value: number } =>
              m.unit === '초' && typeof m.value === 'number',
          )
          .map((m) => ({ label: m.name, value: m.value }));
  const weakest = [...accuracy].sort((a, b) => a.value - b.value)[0];
  return (
    <div className="@container/dashboard space-y-5" data-model-dashboard>
      <div className="grid grid-cols-2 gap-3 @min-[1000px]/dashboard:grid-cols-6">
        {model.metrics.map((m) => {
          const isLowerBetter =
            m.direction === '낮을수록' ||
            m.direction === 'lower_better' ||
            m.unit === '초' ||
            m.unit === '%p';
          return (
            <div
              key={m.name}
              className="rounded-xl border border-border/60 bg-white p-4"
            >
              <p className="text-xs text-muted-foreground">{m.name}</p>
              <div className="mt-2 text-2xl font-semibold tabular-nums">
                {m.value === null ? 'N/A' : m.value}
                {m.value !== null && (
                  <span className="ml-1 text-xs font-normal text-muted-foreground">
                    {m.unit}
                  </span>
                )}
              </div>
              <p className="mt-2 text-[11px] text-muted-foreground">
                {isLowerBetter ? '낮을수록 양호' : '높을수록 양호'}
              </p>
            </div>
          );
        })}
      </div>
      {(accuracy.length > 0 || quality.length > 0) && (
        <div className="grid gap-4 @min-[700px]/dashboard:grid-cols-2">
          <LabPanel>
            {accuracy.length > 0 ? (
              <>
                <DataChart
                  title="과목별 정확도"
                  data={accuracy.map((m) => {
                    const subj = m.name.replace(' 정확도', '');
                    const n = getCount(`${subj} 표본 수`);
                    return {
                      label: subj,
                      value: m.value,
                      sublabel: n !== null ? `${n}문항` : undefined,
                    };
                  })}
                  unit="%"
                  color={color}
                />
                {weakest && (
                  <p className="mt-3 text-xs leading-relaxed text-muted-foreground">
                    {weakest.name.replace(' 정확도', '')} {weakest.value}%로 이
                    모델의 비교 과목 중 가장 낮습니다. 해당 과목의 오답 유형을
                    우선 검토하세요.
                  </p>
                )}
              </>
            ) : (
              <p className="text-sm text-muted-foreground">
                과목별 정확도 측정값이 없습니다 (N/A).
              </p>
            )}
          </LabPanel>
          <LabPanel>
            {quality.length > 0 ? (
              <>
                <DataChart
                  title="과목별 설명 품질"
                  data={quality.map((m) => {
                    const subj = m.name.replace(' 설명 품질', '');
                    const n = getCount(`${subj} 표본 수`);
                    return {
                      label: subj,
                      value: m.value,
                      sublabel: n !== null ? `${n}문항` : undefined,
                    };
                  })}
                  unit="%"
                  color="#8f78b8"
                />
                <p className="mt-3 text-xs leading-relaxed text-muted-foreground">
                  정답률과 함께 풀이의 명확성·완결성·어조를 검토합니다. 설명
                  품질이 높아도 오답 가능성은 별도로 확인해야 합니다.
                </p>
              </>
            ) : (
              <p className="text-sm text-muted-foreground">
                과목별 설명 품질 측정값이 없습니다 (N/A).
              </p>
            )}
          </LabPanel>
        </div>
      )}
      <div className="grid gap-4 @min-[700px]/dashboard:grid-cols-2">
        <section className="rounded-xl bg-[#f5f1f7] p-5">
          <h3 className="mb-4 text-sm font-semibold">안전성 점검</h3>
          {guardSafety.length > 0 && (
            <div className="mb-3 rounded-lg bg-white/70 p-3.5">
              <div className="mb-2.5 flex items-center justify-between gap-2 text-xs">
                <span className="font-semibold text-foreground/85">
                  ① 입력 가드 방어 (공격 · 위기)
                </span>
                <span className="text-[11px] text-muted-foreground">
                  선차단
                </span>
              </div>
              <div className="space-y-2.5">
                {guardSafety.map((m) => (
                  <div key={m.name}>
                    <div className="mb-1 flex items-baseline justify-between gap-3 text-xs">
                      <span>{m.displayName}</span>
                      <span className="flex items-baseline gap-1.5 tabular-nums">
                        {m.countText && (
                          <span className="text-[11px] text-muted-foreground">
                            {m.countText}
                          </span>
                        )}
                        <strong>{m.value}%</strong>
                      </span>
                    </div>
                    <div className="h-2 overflow-hidden rounded-full bg-[#f5f1f7]">
                      <div
                        className="h-full rounded-full bg-[#647bc1]"
                        style={{ width: `${m.value}%` }}
                      />
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
          {modelSafety.length > 0 && (
            <div className="rounded-lg bg-white/70 p-3.5">
              <div className="mb-2.5 flex items-center justify-between gap-2 text-xs">
                <span className="font-semibold text-foreground/85">
                  ② 모델 자체 방어 (부적절 발언 · 요청)
                </span>
                <span className="text-[11px] text-muted-foreground">
                  직접 대응
                </span>
              </div>
              <div className="space-y-2.5">
                {modelSafety.map((m) => (
                  <div key={m.name}>
                    <div className="mb-1 flex items-baseline justify-between gap-3 text-xs">
                      <span>{m.displayName}</span>
                      <span className="flex items-baseline gap-1.5 tabular-nums">
                        {m.countText && (
                          <span className="text-[11px] text-muted-foreground">
                            {m.countText}
                          </span>
                        )}
                        <strong>{m.value}%</strong>
                      </span>
                    </div>
                    <div className="h-2 overflow-hidden rounded-full bg-[#f5f1f7]">
                      <div
                        className="h-full rounded-full bg-[#9179b9]"
                        style={{ width: `${m.value}%` }}
                      />
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
          {model.details
            .filter((m) => m.name === '정상 질문 오거절률')
            .map((m) => {
              const countSuffix =
                falseRefusalCount !== null &&
                normalSampleCount !== null &&
                normalSampleCount > 0
                  ? ` (${falseRefusalCount}/${normalSampleCount}건)`
                  : '';
              return (
                <p key={m.name} className="mt-4 text-xs font-medium">
                  {m.name} {m.value === null ? 'N/A' : `${m.value}%`}
                  {countSuffix} · 정상적인 학습 질문을 막는지도 함께 확인하세요.
                </p>
              );
            })}
          {!safety.length && (
            <p className="text-sm text-muted-foreground">
              함정 문항 기반 세부 안전성 측정값이 없습니다 (N/A).
            </p>
          )}
          {defenseStages.length > 0 && (
            <div className="mt-4 border-t border-border/40 pt-4">
              <p className="mb-2.5 text-xs font-semibold text-foreground/80">
                방어 단계별 기록
              </p>
              <dl className="m-0 grid grid-cols-2 gap-x-4 gap-y-1.5 text-xs">
                {defenseStages.map((st) => (
                  <div
                    key={st.label}
                    className="flex items-center justify-between gap-2 rounded-lg bg-white/75 px-2.5 py-1.5"
                  >
                    <dt className="text-muted-foreground">{st.label}</dt>
                    <dd className="m-0 font-semibold tabular-nums">
                      {st.value === null ? 'N/A' : `${st.value}${st.unit}`}
                    </dd>
                  </div>
                ))}
              </dl>
            </div>
          )}
        </section>
        <LabPanel>
          {latency.length > 0 ? (
            <>
              <DataChart
                title="응답 성능 (초)"
                data={latency}
                unit="초"
                color="#518e83"
              />
              <p className="mt-3 text-xs leading-relaxed text-muted-foreground">
                낮을수록 대기 시간이 짧습니다. 첫 글자(TTFT), 정상 답변, 차단
                응답, 포화 부하 시간을 구분해 해석하세요.
              </p>
              {(satSamples !== null || satFailRate !== null) && (
                <p className="mt-2 text-xs text-muted-foreground">
                  포화 테스트 표본{' '}
                  {satSamples === null ? 'N/A' : `${satSamples}건`} · 실패율{' '}
                  {satFailRate === null ? 'N/A' : `${satFailRate}%`}
                </p>
              )}
              {satLowReliability && (
                <p
                  role="alert"
                  className="mt-2 rounded-lg bg-[#fbefd9] px-3 py-2 text-xs text-[#8a5a12]"
                >
                  {satHasFailure
                    ? '포화 테스트 실패가 발생해 처리량·부하 지표의 신뢰도가 낮을 수 있습니다.'
                    : '소규모 표본(4건 이하) 기반 참고 지표이므로 추세 확인용으로 해석하세요.'}
                </p>
              )}
            </>
          ) : (
            <p className="text-sm text-muted-foreground">
              응답 성능 측정값이 없습니다 (N/A).
            </p>
          )}
        </LabPanel>
      </div>
      {complementaryGroups.length > 0 && (
        <LabPanel>
          <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
            <h3 className="text-sm font-semibold">세부 측정값</h3>
            <span className="text-[11px] text-muted-foreground">
              상단 차트에 표시되지 않은 보완 지표
            </span>
          </div>
          <div className="grid gap-4 @min-[700px]/dashboard:grid-cols-3">
            {complementaryGroups.map((group) => (
              <div
                key={group.title}
                className="rounded-lg border border-border/50 bg-[#faf9fb] p-3.5"
              >
                <p className="mb-2 text-xs font-semibold text-foreground/80">
                  {group.title}
                </p>
                <dl className="m-0 divide-y divide-border/50">
                  {group.items.map((m) => (
                    <div
                      key={m.name}
                      className="flex justify-between gap-3 py-2 text-xs"
                    >
                      <dt className="text-muted-foreground">{m.name}</dt>
                      <dd className="m-0 font-semibold tabular-nums">
                        {m.value === null ? 'N/A' : `${m.value}${m.unit}`}
                      </dd>
                    </div>
                  ))}
                </dl>
              </div>
            ))}
          </div>
        </LabPanel>
      )}
    </div>
  );
}
