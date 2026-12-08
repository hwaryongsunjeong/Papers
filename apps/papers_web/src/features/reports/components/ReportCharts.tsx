import { reportsClassNames } from '@/features/reports/components/reportsStyles';
import type { ReactNode } from 'react';
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui';

export function ReportTooltip({
  label,
  children,
}: {
  label: string;
  children: ReactNode;
}) {
  return (
    <Tooltip>
      <TooltipTrigger asChild>{children}</TooltipTrigger>
      <TooltipContent>{label}</TooltipContent>
    </Tooltip>
  );
}
export function WeeklyTrend({
  scores,
  counts = [312, 284, 301, 240],
}: {
  scores: number[];
  counts?: number[];
}) {
  const history = [78, 80, 83, 85, ...scores.slice(0, 4).reverse()];
  const dates = [
    '10/9',
    '10/16',
    '10/23',
    '10/30',
    '11/6',
    '11/13',
    '11/20',
    '11/27',
  ];
  const totals = [238, 264, 256, 289, ...counts.slice(0, 4).reverse()];
  const x = (i: number) => 40 + i * 80,
    y = (v: number) => 185 - (v - 63) * 6.35;
  return (
    <>
      <div className={reportsClassNames('reportChartHeading')}>
        <h2>추천 · 비추천 추이 (주간)</h2>
        <span className={reportsClassNames('reportLegend')}>
          <i className={reportsClassNames('positive')} />
          추천 <i className={reportsClassNames('negative')} />
          비추천 <i className={reportsClassNames('line')} />
          추천 비율
        </span>
      </div>
      <svg
        data-export-chart=""
        xmlns="http://www.w3.org/2000/svg"
        viewBox="0 0 640 220"
        preserveAspectRatio="none"
        width="100%"
        role="img"
        aria-label={dates
          .map((date, i) => date + ' 추천 ' + history[i] + '%')
          .join(', ')}
      >
        {[15, 75, 135, 195].map((line) => (
          <path key={line} d={'M0 ' + line + ' H640'} stroke="#f0f0f2" />
        ))}
        {history.map((ratio, i) => {
          const positive = Math.round((totals[i] * ratio) / 100),
            negative = totals[i] - positive,
            barHeight = totals[i] / 1.85;
          const label = `${dates[i]} · 긍정 ${positive}건 · 부정 ${negative}건 · 중립 0건 · 추천 비율 ${ratio}%`;
          return (
            <ReportTooltip key={dates[i]} label={label}>
              <g
                className={reportsClassNames('weeklyBar')}
                tabIndex={0}
                role="img"
                aria-label={label}
              >
                <rect
                  className={reportsClassNames('barHitArea')}
                  x={x(i) - 34}
                  y="12"
                  width="68"
                  height="177"
                  fill="transparent"
                />
                <rect
                  x={x(i) - 22}
                  y={190 - barHeight}
                  width="44"
                  height={barHeight * (1 - ratio / 100)}
                  rx="2"
                  fill={i === 7 ? '#e59170' : '#efc3b0'}
                />
                <rect
                  x={x(i) - 22}
                  y={190 - (barHeight * ratio) / 100 + 1}
                  width="44"
                  height={(barHeight * ratio) / 100 - 1}
                  rx="2"
                  fill={i === 7 ? '#418f7b' : '#94bfb5'}
                />
                <text
                  x={x(i)}
                  y="204"
                  textAnchor="middle"
                  fontSize="11"
                  fill={i === 7 ? '#18181b' : '#9999a5'}
                  fontWeight={i === 7 ? 600 : 400}
                >
                  {dates[i]}
                </text>
              </g>
            </ReportTooltip>
          );
        })}
        <polyline
          fill="none"
          stroke="#303034"
          strokeWidth="1.8"
          points={history.map((v, i) => x(i) + ',' + y(v)).join(' ')}
          pointerEvents="none"
        />
        {history.map((v, i) => (
          <g key={i} pointerEvents="none">
            <circle
              cx={x(i)}
              cy={y(v)}
              r="3"
              fill="white"
              stroke="#303034"
              strokeWidth="1.8"
            />
            {[0, 6, 7].includes(i) && (
              <text
                x={x(i)}
                y={y(v) - 9}
                textAnchor="middle"
                fontSize="11"
                fontWeight="600"
                fill="#303034"
              >
                {v}%
              </text>
            )}
          </g>
        ))}
      </svg>
      <div className={reportsClassNames('reportMobileDates')} aria-hidden>
        {dates.map((date) => (
          <span key={date}>{date}</span>
        ))}
      </div>
    </>
  );
}
export function SentimentBars({
  negative = [44, 42, 35, 22, 13, 7],
  previous = [30, 33, 24, 21, 15, 10],
}: {
  negative?: number[];
  previous?: number[];
}) {
  const names = [
    '최적화',
    '버그 · 안정성',
    '결제 · BM',
    '밸런스',
    '조작감',
    '그래픽 · 연출',
  ];
  const neutral = [22, 20, 24, 26, 24, 15];
  return (
    <>
      <div className={reportsClassNames('reportChartHeading')}>
        <h2>속성별 감성 분포</h2>
        <span className={reportsClassNames('reportLegend')}>
          <i className={reportsClassNames('positive')} />
          긍정 <i className={reportsClassNames('neutral')} />
          중립 <i className={reportsClassNames('negative')} />
          부정
        </span>
      </div>
      <div className={reportsClassNames('sentimentRows')}>
        {names.map((name, i) => {
          const positive = 100 - negative[i] - neutral[i],
            delta = negative[i] - previous[i];
          return (
            <ReportTooltip
              key={name}
              label={`${name} · 긍정 ${positive}% · 중립 ${neutral[i]}% · 부정 ${negative[i]}%`}
            >
              <div className={reportsClassNames('sentimentRow')} tabIndex={0}>
                <span>{name}</span>
                <div className={reportsClassNames('sentimentTrack')}>
                  <i
                    className="bg-[#418f7b]"
                    style={{ width: positive + '%' }}
                  />
                  <i
                    className="bg-[#d4d4d8]"
                    style={{ width: neutral[i] + '%' }}
                  />
                  <i
                    className="bg-[#e59170]"
                    style={{ width: negative[i] + '%' }}
                  />
                </div>
                <span
                  className={reportsClassNames(
                    delta > 2 ? 'negativeDelta' : '',
                  )}
                >
                  {delta > 0 ? '+' : ''}
                  {delta}%p
                </span>
              </div>
            </ReportTooltip>
          );
        })}
      </div>
      <p className={reportsClassNames('chartNote')}>
        오른쪽 수치는 지난주 대비 부정 비율 변화
      </p>
    </>
  );
}
