/** shadcn 툴팁과 같은 모양의 작은 상자. Recharts 차트들이 같이 쓴다 */
export function TipBox({
  title,
  rows,
}: {
  title: string;
  rows: { label: string; value: string; color?: string }[];
}) {
  return (
    <div className="grid min-w-36 gap-1.5 rounded-lg border border-border/60 bg-background px-2.5 py-1.5 text-xs shadow-xl">
      <p className="m-0 font-medium">{title}</p>
      {rows.map((row) => (
        <div key={row.label} className="flex items-center gap-2">
          {row.color && (
            <span
              className="size-2.5 shrink-0 rounded-[2px]"
              style={{ background: row.color }}
            />
          )}
          <span className="text-muted-foreground">{row.label}</span>
          <span className="ml-auto font-mono font-medium tabular-nums">
            {row.value}
          </span>
        </div>
      ))}
    </div>
  );
}

export type TipProps<T> = {
  active?: boolean;
  payload?: readonly { payload?: T }[];
};

export const tipData = <T,>(props: TipProps<T>): T | null =>
  props.active && props.payload?.length
    ? (props.payload[0].payload ?? null)
    : null;
