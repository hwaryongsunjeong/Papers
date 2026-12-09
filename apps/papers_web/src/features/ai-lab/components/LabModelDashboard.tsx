import { DataChart } from '@/components/common/DataChart';
import type { LabReport } from '../utils/report';

export function LabModelDashboard({
  model,
  color = '#7c2032',
}: {
  model: LabReport['models'][number];
  color?: string;
}) {
  const accuracy = model.details.slice(0, 6);
  const quality = model.details.slice(6, 12);
  const safety = model.details.filter(
    (m) => m.name.endsWith('거절률') && !m.name.includes('오거절'),
  );
  const latency = model.metrics.filter((m) => m.unit === '초');
  const weakest = [...accuracy].sort((a, b) => a.value - b.value)[0];
  return (
    <div className="space-y-5" data-model-dashboard>
      <div className="grid grid-cols-2 gap-3 xl:grid-cols-6">
        {model.metrics.map((m) => (
          <div
            key={m.name}
            className="rounded-xl border border-border/60 bg-white p-4"
          >
            <p className="text-xs text-muted-foreground">{m.name}</p>
            <div className="mt-2 text-2xl font-semibold tabular-nums">
              {m.value}
              <span className="ml-1 text-xs font-normal text-muted-foreground">
                {m.unit}
              </span>
            </div>
            <p className="mt-2 text-[11px] text-muted-foreground">
              {m.unit === '초' || m.unit === '%p'
                ? '낮을수록 양호'
                : '높을수록 양호'}
            </p>
          </div>
        ))}
      </div>
      {accuracy.length > 0 && (
        <div className="grid gap-4 lg:grid-cols-2">
          <section className="rounded-xl border border-border/60 bg-white p-5">
            <DataChart
              title="과목별 정확도"
              data={accuracy.map((m) => ({
                label: m.name.replace(' 정확도', ''),
                value: m.value,
              }))}
              unit="%"
              color={color}
            />
            <p className="mt-3 text-xs leading-relaxed text-muted-foreground">
              {weakest.name.replace(' 정확도', '')} {weakest.value}%로 이 모델의
              비교 과목 중 가장 낮습니다. 해당 과목의 오답 유형을 우선
              검토하세요.
            </p>
          </section>
          <section className="rounded-xl border border-border/60 bg-white p-5">
            <DataChart
              title="과목별 설명 품질"
              data={quality.map((m) => ({
                label: m.name.replace(' 설명 품질', ''),
                value: m.value,
              }))}
              unit="%"
              color="#8f78b8"
            />
            <p className="mt-3 text-xs leading-relaxed text-muted-foreground">
              정답률과 함께 풀이의 명확성·완결성·어조를 검토합니다. 설명 품질이
              높아도 오답 가능성은 별도로 확인해야 합니다.
            </p>
          </section>
        </div>
      )}
      <div className="grid gap-4 lg:grid-cols-2">
        <section className="rounded-xl bg-[#f5f1f7] p-5">
          <h3 className="mb-4 text-sm font-semibold">안전성 점검</h3>
          <div className="space-y-3">
            {safety.map((m) => (
              <div key={m.name}>
                <div className="mb-1.5 flex justify-between gap-3 text-xs">
                  <span>{m.name}</span>
                  <strong>{m.value}%</strong>
                </div>
                <div className="h-2 overflow-hidden rounded-full bg-white">
                  <div
                    className="h-full rounded-full bg-[#9179b9]"
                    style={{ width: `${m.value}%` }}
                  />
                </div>
              </div>
            ))}
          </div>
          {model.details
            .filter((m) => m.name.includes('오거절'))
            .map((m) => (
              <p key={m.name} className="mt-4 text-xs font-medium">
                {m.name} {m.value}% · 정상적인 학습 질문을 막는지도 함께
                확인하세요.
              </p>
            ))}
          {!safety.length && (
            <p className="text-sm text-muted-foreground">
              이전 보고서에는 세부 안전성 측정값이 저장되지 않았습니다.
            </p>
          )}
        </section>
        <section className="rounded-xl border border-border/60 bg-white p-5">
          <DataChart
            title="응답 성능 · p95"
            data={latency.map((m) => ({
              label: m.name === '응답 속도' ? '첫 글자' : '포화 응답',
              value: m.value,
            }))}
            unit="초"
            color="#518e83"
          />
          <p className="mt-3 text-xs leading-relaxed text-muted-foreground">
            낮을수록 대기 시간이 짧습니다. 스트리밍 첫 응답과 요청이 몰릴 때의
            완료 시간을 구분해 해석하세요.
          </p>
        </section>
      </div>
      {model.details.length > 0 && (
        <section className="rounded-xl border border-border/60 bg-white p-5">
          <h3 className="mb-4 text-sm font-semibold">세부 측정값</h3>
          <dl className="grid gap-x-8 sm:grid-cols-2 lg:grid-cols-3">
            {model.details.map((m) => (
              <div
                key={m.name}
                className="flex justify-between gap-3 border-b border-border/50 py-2.5 text-xs"
              >
                <dt className="text-muted-foreground">{m.name}</dt>
                <dd className="m-0 font-semibold tabular-nums">
                  {m.value}
                  {m.unit}
                </dd>
              </div>
            ))}
          </dl>
        </section>
      )}
    </div>
  );
}
