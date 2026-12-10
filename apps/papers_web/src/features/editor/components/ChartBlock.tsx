'use client';
import { createReactBlockSpec } from '@blocknote/react';
import { DataChart } from '@/components/common/DataChart';
import { Input, FormSelect } from '@/components/ui';

export const chartBlock = createReactBlockSpec(
  {
    type: 'pbChart',
    content: 'none',
    propSchema: {
      title: { default: '학습 완료율 추이' },
      chartType: { default: 'bar', values: ['bar', 'line', 'donut'] },
      labels: { default: '1주,2주,3주,4주' },
      values: { default: '68,74,78,82' },
      unit: { default: '%' },
    },
  },
  {
    render: ({ block, editor }) => {
      const p = block.props;
      const labels = p.labels
        .split(',')
        .map((label) => label.trim())
        .filter(Boolean)
        .slice(0, 12);
      const raw = p.values.split(',').map((v) => v.trim());
      const valid =
        labels.length > 0 &&
        labels.length === raw.length &&
        raw.every(
          (v) => v !== '' && Number.isFinite(Number(v)) && Number(v) >= 0,
        );
      return (
        <section
          contentEditable={false}
          className="my-4 w-full rounded-xl border border-border/70 bg-white p-5"
          data-chart-block
        >
          {valid ? (
            <DataChart
              title={p.title}
              type={p.chartType}
              unit={p.unit}
              data={labels.map((label, i) => ({
                label,
                value: Number(raw[i]),
              }))}
            />
          ) : (
            <p role="status" className="text-sm text-muted-foreground">
              항목과 수치를 같은 개수로 입력하면 차트가 표시돼요.
            </p>
          )}
          {editor.isEditable && (
            <details className="mt-3 border-t border-border/60 pt-3 text-xs">
              <summary className="cursor-pointer font-medium text-primary">
                차트 편집
              </summary>
              <div className="mt-3 grid gap-3 sm:grid-cols-2">
                <label className="grid gap-1.5">
                  차트 제목
                  <Input
                    aria-label="차트 제목"
                    value={p.title}
                    onChange={(e) =>
                      editor.updateBlock(block, {
                        props: { title: e.target.value },
                      })
                    }
                  />
                </label>
                <label className="grid gap-1.5">
                  차트 종류
                  <FormSelect
                    aria-label="차트 종류"
                    value={p.chartType}
                    onValueChange={(value) =>
                      editor.updateBlock(block, {
                        props: { chartType: value as typeof p.chartType },
                      })
                    }
                  >
                    <option value="bar">막대 차트</option>
                    <option value="line">추이 차트</option>
                    <option value="donut">도넛 차트</option>
                  </FormSelect>
                </label>
                <label className="grid gap-1.5">
                  항목 · 쉼표로 구분, 최대 12개
                  <Input
                    aria-label="차트 항목"
                    value={p.labels}
                    onChange={(e) =>
                      editor.updateBlock(block, {
                        props: { labels: e.target.value },
                      })
                    }
                  />
                </label>
                <label className="grid gap-1.5">
                  수치 · 항목 순서대로 입력
                  <Input
                    aria-label="차트 수치"
                    value={p.values}
                    onChange={(e) =>
                      editor.updateBlock(block, {
                        props: { values: e.target.value },
                      })
                    }
                  />
                </label>
                <label className="grid gap-1.5">
                  단위
                  <Input
                    aria-label="차트 단위"
                    value={p.unit}
                    maxLength={8}
                    onChange={(e) =>
                      editor.updateBlock(block, {
                        props: { unit: e.target.value },
                      })
                    }
                  />
                </label>
              </div>
            </details>
          )}
        </section>
      );
    },
  },
);
