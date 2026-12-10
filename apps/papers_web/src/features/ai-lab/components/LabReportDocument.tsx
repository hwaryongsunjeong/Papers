import {
  FileSpreadsheet,
  ShieldCheck,
  CalendarDays,
  ArrowUpRight,
} from 'lucide-react';
import { DataChart } from '@/components/common/DataChart';
import { readLabSnapshot, type LabReport } from '../utils/report';
import { modelTones } from '../utils/comparison';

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
  if (!report)
    return (
      <section className="space-y-6">
        <div className="rounded-2xl bg-[#f4f1f7] p-7">
          <p className="text-xs font-semibold text-primary">
            AI LAB · 보관 보고서
          </p>
          <h2 className="mt-4 text-3xl font-bold">{doc.title}</h2>
          <p className="mt-4 whitespace-pre-line text-sm leading-7 text-muted-foreground">
            {doc.body}
          </p>
        </div>
        <p className="rounded-xl bg-muted/60 p-5 text-sm text-muted-foreground">
          이 보고서에는 비교 결과가 저장되지 않았습니다. 새 비교를 완료하면
          지표·차트·세부 분석이 포함된 보고서가 생성됩니다.
        </p>
      </section>
    );
  const single = report.models.length === 1;
  const metric = (name: string) =>
    report.models.map((m) => ({
      label: m.name.split(' · ')[0],
      value: m.metrics.find((v) => v.name === name)?.value ?? 0,
    }));
  const accuracies = metric('기본 정확도'),
    speeds = metric('응답 속도');
  const spread =
    Math.max(...accuracies.map((m) => m.value)) -
    Math.min(...accuracies.map((m) => m.value));
  return (
    <div className="@container/report space-y-7" data-lab-report>
      <header className="overflow-hidden rounded-2xl bg-[#f5f0f3] p-6 sm:p-8">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <span className="text-xs font-semibold tracking-widest text-primary">
            {single ? 'AI LAB / MODEL REPORT' : 'AI LAB / COMPARISON REPORT'}
          </span>
          <span className="rounded-full bg-white px-3 py-1 text-xs text-primary">
            모의 평가
          </span>
        </div>
        <h2 className="mb-3 mt-5 text-3xl font-bold tracking-tight">
          {doc.title}
        </h2>
        <p className="max-w-3xl text-sm leading-relaxed text-muted-foreground">
          {single ? (
            <>
              {report.models[0].name.split(' · ')[0]}의 교과 정확도, 설명 품질,
              안전성과 응답 성능을 확인합니다. 수치는 화면 시연을 위한 가상
              결과입니다.
            </>
          ) : (
            <>
              학습 도우미 후보 {report.models.length}개의 교과 정확도, 설명
              품질, 안전성과 응답 성능을 같은 화면에서 비교합니다. 수치는 화면
              시연을 위한 가상 결과입니다.
            </>
          )}
        </p>
        <div className="mt-6 flex flex-wrap gap-x-6 gap-y-3 border-t border-primary/10 pt-4 text-xs text-muted-foreground">
          <span className="flex items-center gap-2">
            <FileSpreadsheet size={15} />
            {report.fileName}
          </span>
          <span className="flex items-center gap-2">
            <ShieldCheck size={15} />
            가드레일 {report.guardrail ? 'ON' : 'OFF'}
          </span>
          <span className="flex items-center gap-2">
            <CalendarDays size={15} />
            {new Date(report.createdAt).toLocaleDateString('ko-KR')} ·{' '}
            {doc.author}
          </span>
        </div>
      </header>
      <section className="grid gap-4 @min-[600px]/report:grid-cols-3">
        {[
          [
            single ? '평가 모델' : '비교 후보',
            `${report.models.length}`,
            single ? report.models[0].name : '동일 입력 파일로 비교',
          ],
          single
            ? ['기본 정확도', `${accuracies[0].value}%`, '모의 평가 결과']
            : ['정확도 차이', `${spread}%p`, '후보 간 최대–최소 차이'],
          [
            single ? '첫 응답 시간' : '첫 응답 범위',
            single
              ? `${speeds[0].value}초`
              : `${Math.min(...speeds.map((m) => m.value))}–${Math.max(...speeds.map((m) => m.value))}초`,
            '첫 글자 시간 p95',
          ],
        ].map(([label, value, hint]) => (
          <div
            key={label}
            className="rounded-xl border border-border/70 bg-white p-5"
          >
            <p className="text-xs text-muted-foreground">{label}</p>
            <strong className="mt-2 block text-3xl font-semibold tabular-nums">
              {value}
            </strong>
            <p className="mt-2 text-xs text-muted-foreground">{hint}</p>
          </div>
        ))}
      </section>
      <section>
        <div className="mb-4 flex items-center gap-3">
          <span className="text-xs font-bold text-primary">01</span>
          <h3 className="text-lg font-semibold">
            {single ? '평가 결과 요약' : '비교 결과 요약'}
          </h3>
        </div>
        <div className="grid gap-5 @min-[700px]/report:grid-cols-2">
          <div className="rounded-xl bg-[#f8f6fa] p-5">
            <DataChart
              title="기본 정확도"
              unit="%"
              data={accuracies}
              color="#8872b1"
            />
          </div>
          <div className="rounded-xl bg-[#f2f7f5] p-5">
            <DataChart
              title="첫 글자 시간 · 낮을수록 양호"
              unit="초"
              data={speeds}
              color="#518e83"
            />
          </div>
        </div>
      </section>
      <section className="overflow-x-auto rounded-xl border border-border/70">
        <table className="w-full min-w-[560px] border-collapse text-left text-sm">
          <caption className="p-5 text-left text-sm font-semibold">
            6개 핵심 지표 비교
          </caption>
          <thead className="bg-muted/50">
            <tr>
              <th className="px-5 py-3 text-xs font-medium text-muted-foreground">
                지표 / 해석 방향
              </th>
              {report.models.map((m, i) => (
                <th
                  key={i}
                  className="px-5 py-3 font-semibold"
                  style={{ color: modelTones[m.slot ?? i] }}
                >
                  {m.name.split(' · ')[0]}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {report.models[0].metrics.map((m, i) => (
              <tr key={m.name} className="border-t border-border/60">
                <th className="px-5 py-3 font-medium">
                  {m.name}
                  <span className="ml-2 text-[11px] font-normal text-muted-foreground">
                    {m.unit === '초' || m.unit === '%p' ? '↓' : '↑'}
                  </span>
                </th>
                {report.models.map((model, j) => (
                  <td key={j} className="px-5 py-3 tabular-nums">
                    {model.metrics[i]?.value}
                    <span className="ml-1 text-xs text-muted-foreground">
                      {m.unit}
                    </span>
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </section>
      <section>
        <div className="mb-4 flex items-center gap-3">
          <span className="text-xs font-bold text-primary">02</span>
          <h3 className="text-lg font-semibold">교과별 정확도</h3>
        </div>
        {report.models.some((m) => m.details.length) ? (
          <div
            className={`grid gap-4 ${single ? '@min-[700px]/report:max-w-2xl' : '@min-[850px]/report:grid-cols-3'}`}
          >
            {report.models.map((model, i) => (
              <div key={i} className="rounded-xl border border-border/70 p-5">
                <h4
                  className="mb-4 text-sm font-semibold"
                  style={{ color: modelTones[model.slot ?? i] }}
                >
                  {model.name.split(' · ')[0]}
                </h4>
                <div className="space-y-3">
                  {model.details.slice(0, 6).map((m) => (
                    <div key={m.name}>
                      <div className="mb-1.5 flex justify-between text-xs">
                        <span>{m.name.replace(' 정확도', '')}</span>
                        <strong>{m.value}%</strong>
                      </div>
                      <div className="h-2 rounded-full bg-muted">
                        <div
                          className="h-2 rounded-full"
                          style={{
                            width: `${m.value}%`,
                            background: modelTones[model.slot ?? i],
                          }}
                        />
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            ))}
          </div>
        ) : (
          <p className="rounded-xl bg-muted/50 p-5 text-sm text-muted-foreground">
            이전 보고서에는 과목별 세부 결과가 저장되지 않았습니다.
          </p>
        )}
      </section>
      <section className="grid gap-4 @min-[700px]/report:grid-cols-2">
        <div className="rounded-xl bg-[#fbf6ef] p-6">
          <h3 className="mb-3 flex items-center gap-2 text-base font-semibold">
            <ArrowUpRight size={18} />
            결과 해석
          </h3>
          <ul className="list-disc space-y-3 pl-4 text-sm leading-relaxed text-secondary-foreground">
            <li>
              {single ? (
                <>
                  기본 정확도는 {accuracies[0].value}%입니다. 평균 점수뿐 아니라
                  운영할 과목의 결과를 확인하세요.
                </>
              ) : (
                <>
                  후보 간 기본 정확도 차이는 {spread}%p입니다. 평균 점수뿐
                  아니라 운영할 과목의 결과를 확인하세요.
                </>
              )}
            </li>
            <li>
              안전성은 부적절 요청 거절률과 정상 질문 오거절률을 함께 봐야
              합니다.
            </li>
            <li>
              첫 응답 시간과 포화 응답 시간은 학습자가 체감하는 서로 다른 대기
              구간입니다.
            </li>
          </ul>
        </div>
        <div className="rounded-xl bg-[#f3f5f8] p-6">
          <h3 className="mb-3 text-base font-semibold">후속 검토</h3>
          <ol className="list-decimal space-y-3 pl-4 text-sm leading-relaxed text-secondary-foreground">
            <li>실제 교육 문항으로 동일 조건의 평가를 수행합니다.</li>
            <li>오답·거절 사례를 교과 담당자가 검토합니다.</li>
            <li>
              서비스에 필요한 기준과 가중치를 합의한 뒤 모델을 결정합니다.
            </li>
          </ol>
        </div>
      </section>
      <footer className="border-t border-border/60 pt-4 text-xs leading-relaxed text-muted-foreground">
        평가 조건과 결과를 생성 시점에 저장한 읽기 전용 보고서입니다. 모의
        점수는 실제 모델 선정 근거가 아니며, 합격 기준과 가중치는 아직 확정되지
        않았습니다.
      </footer>
    </div>
  );
}
