import { useId } from 'react';

export type ChartDatum = { label: string; value: number; sublabel?: string };
const colors = [
  '#7c2032',
  '#647bc1',
  '#518e83',
  '#a38bc2',
  '#c69555',
  '#8e9aa9',
];

/** A responsive, deterministic chart shared by editable blocks and saved reports. */
export function DataChart({
  data,
  type = 'bar',
  title,
  unit = '',
  color = colors[0],
}: {
  data: ChartDatum[];
  type?: 'bar' | 'line' | 'donut';
  title: string;
  unit?: string;
  color?: string;
}) {
  const id = useId();
  const values = data.slice(0, 12).map((d) => ({
    ...d,
    value: Math.max(0, Number.isFinite(d.value) ? d.value : 0),
  }));
  const max = Math.max(unit === '%' ? 100 : 1, ...values.map((d) => d.value));
  const total = values.reduce((sum, d) => sum + d.value, 0);
  const plot = { left: 42, top: 24, width: 510, height: 160 };
  const step = plot.width / Math.max(1, values.length);
  const hasSublabel = values.some((d) => Boolean(d.sublabel));
  return (
    <figure className="m-0 w-full min-w-0" aria-labelledby={id}>
      <figcaption id={id} className="mb-4 text-sm font-semibold">
        {title}
      </figcaption>
      {type === 'donut' ? (
        <div className="flex flex-wrap items-center justify-center gap-6">
          <svg
            viewBox="0 0 220 220"
            className="w-48 max-w-full shrink-0"
            role="img"
            aria-label={`${title}: ${values.map((d) => `${d.label} ${d.value}${unit}`).join(', ')}`}
          >
            <circle
              cx="110"
              cy="110"
              r="76"
              fill="none"
              stroke="#f0f0f3"
              strokeWidth="28"
            />
            {values.map((d, i) => {
              const share = total ? (d.value / total) * 100 : 0;
              const start = total
                ? (values
                    .slice(0, i)
                    .reduce((sum, item) => sum + item.value, 0) /
                    total) *
                  100
                : 0;
              return (
                <circle
                  key={i}
                  cx="110"
                  cy="110"
                  r="76"
                  fill="none"
                  pathLength="100"
                  stroke={colors[i % colors.length]}
                  strokeWidth="28"
                  strokeDasharray={`${share} ${100 - share}`}
                  strokeDashoffset={-start}
                  transform="rotate(-90 110 110)"
                >
                  <title>
                    {d.label}: {d.value}
                    {unit}
                  </title>
                </circle>
              );
            })}
            <text
              x="110"
              y="108"
              textAnchor="middle"
              fontSize="27"
              fontWeight="700"
              fill="currentColor"
            >
              {total.toLocaleString()}
            </text>
            <text
              x="110"
              y="132"
              textAnchor="middle"
              fontSize="12"
              fill="#71717a"
            >
              합계 {unit}
            </text>
          </svg>
          <ul className="m-0 min-w-32 list-none space-y-3 p-0 text-xs">
            {values.map((d, i) => (
              <li key={i} className="flex items-center gap-2">
                <span
                  className="size-2.5 rounded-full"
                  style={{ background: colors[i % colors.length] }}
                />
                <span className="flex-1">{d.label}</span>
                <strong className="ml-4 tabular-nums">
                  {d.value}
                  {unit}
                </strong>
              </li>
            ))}
          </ul>
        </div>
      ) : (
        <svg
          viewBox={hasSublabel ? '0 0 580 236' : '0 0 580 226'}
          className="block h-auto w-full"
          role="img"
          aria-label={`${title}: ${values.map((d) => `${d.label} ${d.value}${unit}`).join(', ')}`}
        >
          {[0, 0.5, 1].map((n) => (
            <g key={n}>
              <line
                x1={plot.left}
                x2={plot.left + plot.width}
                y1={plot.top + plot.height * (1 - n)}
                y2={plot.top + plot.height * (1 - n)}
                stroke="#e8e8ee"
                strokeDasharray={n ? '3 4' : undefined}
              />
              <text
                x={plot.left - 8}
                y={plot.top + plot.height * (1 - n) + 4}
                textAnchor="end"
                fontSize="10"
                fill="#71717a"
              >
                {Number((max * n).toFixed(1))}
              </text>
            </g>
          ))}
          {type === 'line' && (
            <polyline
              fill="none"
              stroke={color}
              strokeWidth="3"
              strokeLinejoin="round"
              points={values
                .map(
                  (d, i) =>
                    `${plot.left + step * (i + 0.5)},${plot.top + plot.height * (1 - d.value / max)}`,
                )
                .join(' ')}
            />
          )}
          {values.map((d, i) => {
            const x = plot.left + step * (i + 0.5),
              y = plot.top + plot.height * (1 - d.value / max);
            return (
              <g key={i}>
                {type === 'bar' ? (
                  <rect
                    x={x - step * 0.28}
                    y={y}
                    width={step * 0.56}
                    height={(plot.height * d.value) / max}
                    rx="5"
                    fill={color}
                    opacity={0.65 + (i / Math.max(1, values.length)) * 0.35}
                  />
                ) : (
                  <circle
                    cx={x}
                    cy={y}
                    r="4.5"
                    fill="white"
                    stroke={color}
                    strokeWidth="3"
                  />
                )}
                <text
                  x={x}
                  y={Math.max(12, y - 8)}
                  textAnchor="middle"
                  fontSize="11"
                  fontWeight="600"
                  fill="currentColor"
                >
                  {d.value}
                  {unit}
                </text>
                <text
                  x={x}
                  y="207"
                  textAnchor="middle"
                  fontSize="11"
                  fill="#71717a"
                >
                  {d.label.length > 8 ? d.label.slice(0, 7) + '…' : d.label}
                </text>
                {d.sublabel && (
                  <text
                    x={x}
                    y="222"
                    textAnchor="middle"
                    fontSize="9.5"
                    fill="#a1a1aa"
                  >
                    {d.sublabel}
                  </text>
                )}
                <title>
                  {d.label}
                  {d.sublabel ? ` (${d.sublabel})` : ''}: {d.value}
                  {unit}
                </title>
              </g>
            );
          })}
        </svg>
      )}
    </figure>
  );
}
