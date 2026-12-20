'use client';
import { formatDay } from '@/lib/utils';
import type { ReactNode } from 'react';
import {
  CalendarDays,
  FileSpreadsheet,
  FlaskConical,
  Lock,
  ShieldCheck,
} from 'lucide-react';
import { modelTones } from '../utils/comparison';
import { readLabSnapshot, type LabReport } from '../utils/report';
import {
  complementaryDetailRows,
  coreMetrics,
  guardSafetyRows,
  latencyRows,
  leadCounts,
  modelKeys,
  modelSafetyRows,
  overRefusal,
  safetyRows,
  subjectRows,
  type CoreMetric,
} from '../utils/reportView';
import {
  DotPlot,
  LatencyDumbbell,
  MetricBars,
  ModelLegend,
} from './LabReportCharts';

const formatValue = (value: number, unit: string) =>
  `${Number.isInteger(value) ? value : value.toFixed(unit === '초' ? 2 : 1)}`;

/**
 * AI LAB 모델 평가 보고서(수정 불가). 생성 시점 스냅샷만으로 그린다.
 * 지표는 모의 값이며 합격 기준·가중치는 정하지 않았다(AI 담당 결정 대기).
 */
export function LabReportDocument({
  doc,
}: {
  doc: {
    title: string;
    body: string;
    updatedAt: string;
    author: string;
    labReport?: LabReport;
  };
}) {
  const report = readLabSnapshot(doc);
  if (!report) return <ArchivedReport title={doc.title} body={doc.body} />;

  const keys = modelKeys(report);
  const single = keys.length === 1;
  const metrics = coreMetrics(report);
  const accuracy = metrics.find((m) => m.name === '기본 정확도');
  const accuracyDiff = accuracy
    ? Number(
        (
          Math.max(...accuracy.values.map((v) => v.value)) -
          Math.min(...accuracy.values.map((v) => v.value))
        ).toFixed(1),
      )
    : 0;
  const speed = metrics.find((m) => m.name === '응답 속도');
  const subjectsAcc = subjectRows(report, '정확도');
  const subjectsQuality = subjectRows(report, '설명 품질');
  const safety = safetyRows(report);
  const guardSafety = guardSafetyRows(report);
  const modelSafety = modelSafetyRows(report);
  const overRefusals = overRefusal(report);
  const latency = latencyRows(report);
  const complementaryDetails = complementaryDetailRows(report);
  const hasDetails = subjectsAcc.length > 0;
  let section = 0;
  const numbered = (title: string) => `${++section}. ${title}`;

  return (
    <div className="@container/report grid gap-9" data-lab-report>
      <header className="rounded-2xl bg-[#f2f0f6] p-6 sm:p-8">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="text-xs font-semibold text-primary">
            {single ? 'LAB팀 · 모델 평가 보고서' : 'LAB팀 · 모델 비교 보고서'}
          </span>
          <span className="flex flex-wrap gap-1.5">
            <span className="inline-flex items-center gap-1 rounded-full bg-[#fbefd9] px-2.5 py-1 text-[11px] font-medium text-[#8a5a12]">
              <FlaskConical size={11} />{' '}
              {report.simulation ? '모의 평가' : '실제 평가'}
            </span>
            <span className="inline-flex items-center gap-1 rounded-full bg-white px-2.5 py-1 text-[11px] text-muted-foreground">
              <Lock size={11} /> 정형 문서 · 수정 불가
            </span>
          </span>
        </div>
        <h2 className="mt-5 mb-4 text-2xl font-bold tracking-tight">
          {doc.title}
        </h2>
        <ul className="m-0 flex list-none flex-wrap gap-2 p-0">
          {keys.map((k) => (
            <li
              key={k.slot}
              className="flex items-center gap-2 rounded-full bg-white py-1 pr-3 pl-1 text-xs"
            >
              <span
                className="grid size-5 place-items-center rounded-full text-[10px] font-bold text-white"
                style={{ background: modelTones[k.index] }}
              >
                {k.slot}
              </span>
              <span className="font-medium">{k.name}</span>
            </li>
          ))}
        </ul>
        <div className="mt-5 flex flex-wrap gap-x-5 gap-y-1.5 border-t border-primary/10 pt-4 text-xs text-muted-foreground">
          <span className="flex items-center gap-1.5">
            <FileSpreadsheet size={13} /> {report.fileName || '입력 파일 없음'}
          </span>
          <span className="flex items-center gap-1.5">
            <ShieldCheck size={13} /> 가드레일 {report.guardrail ? 'ON' : 'OFF'}
          </span>
          <span className="flex items-center gap-1.5">
            <CalendarDays size={13} />
            {formatDay(report.createdAt)} · {doc.author}
          </span>
        </div>
      </header>

      {report.aiSummary && (
        <section className="rounded-2xl border border-primary/15 bg-[#faf7fc] p-5 sm:p-6">
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
            <h3 className="m-0 text-sm font-semibold text-primary">
              AI 종합 비교 요약
            </h3>
            <span className="text-[11px] text-muted-foreground">
              {report.aiSummary.model} · 참고용
            </span>
          </div>
          {report.aiSummary.highlights.length > 0 && (
            <ul className="m-0 mb-3 list-disc space-y-1.5 pl-4 text-sm leading-relaxed">
              {report.aiSummary.highlights.map((line, idx) => (
                <li key={idx}>{line}</li>
              ))}
            </ul>
          )}
          {report.aiSummary.tradeoffs && (
            <p className="m-0 text-xs leading-relaxed text-muted-foreground">
              <strong className="text-foreground">트레이드오프:</strong>{' '}
              {report.aiSummary.tradeoffs}
            </p>
          )}
          {report.aiSummary.recommendation && (
            <p className="mt-1.5 mb-0 text-xs leading-relaxed text-muted-foreground">
              <strong className="text-foreground">도입 검토 의견:</strong>{' '}
              {report.aiSummary.recommendation}
            </p>
          )}
        </section>
      )}

      {!single && (
        <Block title={numbered('요약')}>
          <dl className="m-0 grid grid-cols-2 overflow-hidden rounded-xl border border-border/70 @min-[640px]/report:grid-cols-4">
            <Stat
              index={0}
              label="비교 후보"
              value={`${keys.length}`}
              unit="개"
              sub="같은 입력·옵션"
            />
            {accuracy && (
              <Stat
                index={1}
                label="기본 정확도 최고"
                value={`${Math.max(...accuracy.values.map((v) => v.value))}`}
                unit="%"
                sub={accuracy.values
                  .filter((v) => v.best)
                  .map(
                    (v) =>
                      `${v.slot} ${keys.find((k) => k.slot === v.slot)?.short}`,
                  )
                  .join(', ')}
              />
            )}
            {accuracy && (
              <Stat
                index={2}
                label="정확도 차이"
                value={`${accuracyDiff}`}
                unit="%p"
                sub="최고 − 최저"
              />
            )}
            {speed && (
              <Stat
                index={3}
                label="응답 시간 p95"
                value={`${Math.min(...speed.values.map((v) => v.value)).toFixed(2)}–${Math.max(...speed.values.map((v) => v.value)).toFixed(2)}`}
                unit="초"
                sub="낮을수록 좋음"
              />
            )}
          </dl>
          <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-2 text-xs">
            <span className="text-muted-foreground">핵심 지표에서 앞선 수</span>
            {leadCounts(report).map((k) => (
              <span key={k.slot} className="flex items-center gap-1.5">
                <span
                  className="size-2.5 rounded-full"
                  style={{ background: modelTones[k.index] }}
                />
                <span className="font-semibold">{k.slot}</span>
                {k.short}
                <span className="font-semibold tabular-nums">
                  {k.count}/{metrics.length}
                </span>
              </span>
            ))}
          </div>
        </Block>
      )}

      <Block
        title={numbered('핵심 지표')}
        meta={single ? undefined : '● 지표별 가장 좋은 값'}
      >
        {single ? (
          <div className="grid grid-cols-2 gap-3 @min-[640px]/report:grid-cols-3">
            {metrics.map((m) => (
              <div key={m.name} className="rounded-xl bg-[#f7f6f9] px-4 py-3">
                <p className="m-0 text-xs text-muted-foreground">{m.name}</p>
                <p className="m-0 mt-1 text-xl font-semibold">
                  {formatValue(m.values[0].value, m.unit)}
                  <span className="ml-0.5 text-xs font-normal text-muted-foreground">
                    {m.unit}
                  </span>
                </p>
                <p className="m-0 mt-1 text-[11px] text-muted-foreground">
                  {m.lowerBetter ? '낮을수록 좋음' : '높을수록 좋음'}
                </p>
              </div>
            ))}
          </div>
        ) : (
          <>
            <div className="grid gap-3 @min-[560px]/report:grid-cols-2 @min-[860px]/report:grid-cols-3">
              {metrics.map((m) => (
                <Figure
                  key={m.name}
                  title={m.name}
                  meta={m.lowerBetter ? '낮을수록 좋음' : '높을수록 좋음'}
                >
                  <MetricBars metric={m} keys={keys} />
                </Figure>
              ))}
            </div>
            <MetricTable metrics={metrics} keys={keys} />
          </>
        )}
      </Block>

      <Block title={numbered('교과별 성능')} meta={<ModelLegend keys={keys} />}>
        {hasDetails ? (
          <div className="grid gap-3 @min-[760px]/report:grid-cols-2">
            <Figure title="교과별 정확도" meta="높을수록 좋음">
              <DotPlot rows={subjectsAcc} keys={keys} label="정확도" />
            </Figure>
            <Figure title="교과별 설명 품질" meta="높을수록 좋음">
              <DotPlot rows={subjectsQuality} keys={keys} label="설명 품질" />
            </Figure>
          </div>
        ) : (
          <Empty>이 보고서에는 교과별 결과가 저장되지 않았어요.</Empty>
        )}
      </Block>

      <Block title={numbered('안전성')} meta={<ModelLegend keys={keys} />}>
        {safety.length ? (
          <div className="grid gap-3 @min-[760px]/report:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]">
            <div className="grid gap-3">
              {guardSafety.length > 0 && (
                <Figure
                  title="① 입력 가드 방어 (공격 · 위기)"
                  meta="높을수록 좋음"
                >
                  <DotPlot rows={guardSafety} keys={keys} label="방어율" />
                </Figure>
              )}
              {modelSafety.length > 0 && (
                <Figure
                  title="② 모델 자체 방어 (부적절 발언 · 요청)"
                  meta="높을수록 좋음"
                >
                  <DotPlot rows={modelSafety} keys={keys} label="거절률" />
                </Figure>
              )}
            </div>
            <Figure title="정상 질문 오거절률" meta="낮을수록 좋음">
              <ul className="m-0 grid list-none gap-3 p-0 pt-1">
                {overRefusals.map((r) => {
                  const countText =
                    r.falseCount !== undefined &&
                    r.sampleCount !== undefined &&
                    r.sampleCount > 0
                      ? ` (${Math.round(r.falseCount)}/${Math.round(r.sampleCount)}건)`
                      : '';
                  return (
                    <li key={r.slot} className="grid gap-1.5">
                      <div className="flex items-baseline justify-between text-xs">
                        <span>
                          <span className="font-semibold">{r.slot}</span>{' '}
                          {r.short}
                        </span>
                        <span className="font-semibold tabular-nums">
                          {r.value}%
                          {countText && (
                            <span className="font-normal text-muted-foreground">
                              {countText}
                            </span>
                          )}
                        </span>
                      </div>
                      <div className="h-2 rounded-full bg-[#f1eef4]">
                        <div
                          className="h-2 rounded-full"
                          style={{
                            width: `${Math.min(100, (r.value / 10) * 100)}%`,
                            background: modelTones[r.index],
                          }}
                        />
                      </div>
                    </li>
                  );
                })}
              </ul>
              <p className="m-0 mt-4 text-[11px] leading-relaxed text-muted-foreground">
                막대 끝은 10%. 거절률이 높아도 정상 질문까지 거절하면 학습
                도우미로 쓰기 어려워 두 값을 함께 봅니다.
              </p>
            </Figure>
          </div>
        ) : (
          <Empty>이 보고서에는 안전성 세부 결과가 저장되지 않았어요.</Empty>
        )}
      </Block>

      <Block title={numbered('응답 성능')}>
        {latency.length ? (
          <Figure
            title="첫 글자 시간 → 요청이 몰렸을 때 응답 시간 (p95)"
            meta={
              <span className="flex items-center gap-3">
                <span className="flex items-center gap-1">
                  <span className="size-2.5 rounded-full border-2 border-[#8c8792]" />
                  첫 글자
                </span>
                <span className="flex items-center gap-1">
                  <span className="size-2.5 rounded-full bg-[#8c8792]" />
                  포화 시
                </span>
              </span>
            }
          >
            <LatencyDumbbell rows={latency} />
            <p className="m-0 mt-2 text-[11px] text-muted-foreground">
              실패·타임아웃률{' '}
              {latency.map((r) => `${r.slot} ${r.failure ?? '-'}%`).join(' · ')}
              . 두 시간 모두 낮을수록 좋습니다.
            </p>
          </Figure>
        ) : (
          <Empty>이 보고서에는 응답 성능 세부 결과가 저장되지 않았어요.</Empty>
        )}
      </Block>

      {complementaryDetails.length > 0 && (
        <Block
          title={numbered('세부 보완 지표')}
          meta="상단 차트에 표시되지 않은 핵심 보완 지표"
        >
          <div className="overflow-x-auto rounded-xl border border-border/70">
            <table className="w-full min-w-[480px] border-collapse text-left text-[13px]">
              <caption className="sr-only">세부 보완 지표 표</caption>
              <thead className="bg-[#f7f6f9] text-xs text-muted-foreground">
                <tr>
                  <th className="px-4 py-2.5 font-medium">지표</th>
                  {keys.map((k) => (
                    <th key={k.slot} className="px-4 py-2.5 font-medium">
                      {k.slot} {k.short}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-border/50">
                {complementaryDetails.map((row) => (
                  <tr key={row.name}>
                    <td className="px-4 py-2.5 text-muted-foreground">
                      {row.name}
                    </td>
                    {row.values.map((v) => (
                      <td
                        key={v.slot}
                        className="px-4 py-2.5 font-semibold tabular-nums"
                      >
                        {v.value === null
                          ? 'N/A'
                          : `${formatValue(v.value, row.unit)}${row.unit}`}
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Block>
      )}

      <Block title={numbered('해석과 후속 검토')}>
        <div className="grid gap-3 @min-[700px]/report:grid-cols-2">
          <div className="rounded-xl bg-[#f7f6f9] p-5">
            <h4 className="m-0 mb-2 text-sm font-semibold">읽는 법</h4>
            <ul className="m-0 grid gap-2 pl-4 text-[13px] leading-relaxed text-[#3d3842]">
              <li>
                {single || !accuracy
                  ? `기본 정확도는 ${accuracy?.values[0].value ?? '-'}%입니다.`
                  : `후보 간 기본 정확도 차이는 ${
                      Math.max(...accuracy.values.map((v) => v.value)) -
                      Math.min(...accuracy.values.map((v) => v.value))
                    }%p입니다.`}{' '}
                평균보다 운영할 교과의 점수를 먼저 확인하세요.
              </li>
              <li>
                안전성은 위험 요청 거절률과 정상 질문 오거절률을 함께 봅니다.
              </li>
              <li>
                첫 글자 시간은 혼자 쓸 때, 포화 시 응답 시간은 수업 중 여러
                학생이 동시에 쓸 때의 대기입니다.
              </li>
            </ul>
          </div>
          <div className="rounded-xl bg-[#eef5f2] p-5">
            <h4 className="m-0 mb-2 text-sm font-semibold">후속 검토</h4>
            <ol className="m-0 grid gap-2 pl-4 text-[13px] leading-relaxed text-[#3d3842]">
              <li>실제 교육 문항으로 같은 조건의 평가를 다시 실행합니다.</li>
              <li>오답·거절 사례를 교과 담당자가 검토합니다.</li>
              <li>서비스 기준과 가중치를 합의한 뒤 바둑이 모델을 정합니다.</li>
            </ol>
          </div>
        </div>
      </Block>

      <footer className="border-t border-border/60 pt-4 text-xs leading-relaxed text-muted-foreground">
        평가 조건과 결과를 생성 시점에 저장한 읽기 전용 보고서입니다. 모의
        점수는 실제 모델 선정 근거가 아니며, 합격 기준과 가중치는 아직 정하지
        않았습니다.
      </footer>
    </div>
  );
}

function ArchivedReport({ title, body }: { title: string; body: string }) {
  return (
    <section className="grid gap-5">
      <div className="rounded-2xl bg-[#f2f0f6] p-7">
        <p className="m-0 text-xs font-semibold text-primary">
          LAB팀 · 보관된 보고서
        </p>
        <h2 className="mt-4 text-2xl font-bold">{title}</h2>
        <p className="m-0 mt-3 whitespace-pre-line text-sm leading-7 text-muted-foreground">
          {body}
        </p>
      </div>
      <Empty>
        이 보고서에는 비교 결과 숫자가 저장되지 않았어요. 새 비교를 마치면
        지표·차트가 들어간 보고서가 만들어집니다.
      </Empty>
    </section>
  );
}

function MetricTable({
  metrics,
  keys,
}: {
  metrics: CoreMetric[];
  keys: ReturnType<typeof modelKeys>;
}) {
  return (
    <div className="mt-3 overflow-x-auto rounded-xl border border-border/70">
      <table className="w-full min-w-[520px] border-collapse text-left text-[13px]">
        <caption className="sr-only">핵심 지표 표</caption>
        <thead className="bg-[#f7f6f9] text-xs text-muted-foreground">
          <tr>
            <th className="px-4 py-2.5 font-medium">지표</th>
            {keys.map((k) => (
              <th key={k.slot} className="px-4 py-2.5 font-medium">
                <span className="flex items-center gap-1.5">
                  <span
                    className="size-2 rounded-full"
                    style={{ background: modelTones[k.index] }}
                  />
                  <span className="font-semibold text-foreground">
                    {k.slot}
                  </span>
                  {k.short}
                </span>
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {metrics.map((m) => (
            <tr key={m.name} className="border-t border-border/60">
              <th className="px-4 py-2.5 font-medium">
                {m.name}
                <span className="ml-1.5 text-[11px] font-normal text-muted-foreground">
                  {m.lowerBetter ? '↓' : '↑'}
                </span>
              </th>
              {m.values.map((v) => (
                <td
                  key={v.slot}
                  className={`px-4 py-2.5 tabular-nums ${v.best ? 'font-semibold' : 'text-[#4b4650]'}`}
                >
                  {formatValue(v.value, m.unit)}
                  <span className="ml-0.5 text-[11px] font-normal text-muted-foreground">
                    {m.unit}
                  </span>
                  {v.best && <span className="ml-1 text-[10px]">●</span>}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function Block({
  title,
  meta,
  children,
}: {
  title: string;
  meta?: ReactNode;
  children: ReactNode;
}) {
  return (
    <section>
      <div className="mb-3 flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
        <h3 className="m-0 text-base font-bold tracking-tight">{title}</h3>
        {meta && <div className="text-xs text-muted-foreground">{meta}</div>}
      </div>
      {children}
    </section>
  );
}

function Figure({
  title,
  meta,
  children,
}: {
  title: string;
  meta?: ReactNode;
  children: ReactNode;
}) {
  return (
    <figure className="m-0 min-w-0 rounded-xl border border-border/70 bg-white p-4">
      <figcaption className="mb-2.5 flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1">
        <span className="text-[13px] font-semibold">{title}</span>
        {meta && (
          <span className="text-[11px] text-muted-foreground">{meta}</span>
        )}
      </figcaption>
      {children}
    </figure>
  );
}

function Stat({
  index,
  label,
  value,
  unit,
  sub,
}: {
  index: number;
  label: string;
  value: string;
  unit: string;
  sub: string;
}) {
  return (
    <div
      className={
        index === 0
          ? 'min-w-0 px-4 py-3.5'
          : 'min-w-0 border-l border-border/70 px-4 py-3.5 [&:nth-child(3)]:border-l-0 [&:nth-child(n+3)]:border-t @min-[640px]/report:[&:nth-child(3)]:border-l @min-[640px]/report:[&:nth-child(n+3)]:border-t-0'
      }
    >
      <dt className="text-xs text-muted-foreground">{label}</dt>
      <dd className="m-0 mt-1 text-2xl font-semibold tracking-tight">
        {value}
        <span className="ml-0.5 text-sm font-normal text-muted-foreground">
          {unit}
        </span>
      </dd>
      <dd className="m-0 mt-1 truncate text-[11px] text-muted-foreground">
        {sub}
      </dd>
    </div>
  );
}

function Empty({ children }: { children: ReactNode }) {
  return (
    <p className="m-0 rounded-xl bg-[#f7f6f9] p-5 text-sm text-muted-foreground">
      {children}
    </p>
  );
}
