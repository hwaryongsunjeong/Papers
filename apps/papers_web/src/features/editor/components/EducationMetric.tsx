'use client';
import { createReactBlockSpec } from '@blocknote/react';
export const educationMetric = createReactBlockSpec(
  {
    type: 'educationMetric',
    content: 'none',
    propSchema: {
      label: { default: '진도율' },
      value: { default: 0 },
      mode: { default: 'progress', values: ['progress', 'score'] },
    },
  },
  {
    render: ({ block, editor }) => {
      const value = Math.min(100, Math.max(0, block.props.value));
      return (
        <div
          contentEditable={false}
          className="my-3 w-full rounded-xl border border-border bg-muted/40 p-4"
        >
          <div className="flex items-center justify-between gap-3">
            <span className="text-sm font-medium">{block.props.label}</span>
            {editor.isEditable ? (
              <label className="flex items-center gap-1 text-sm">
                <input
                  aria-label={block.props.label}
                  className="w-20 rounded-lg border border-input bg-background px-2 py-1"
                  type="number"
                  min={0}
                  max={100}
                  value={value}
                  onChange={(e) =>
                    editor.updateBlock(block, {
                      props: {
                        value: Math.min(
                          100,
                          Math.max(0, Number(e.target.value)),
                        ),
                      },
                    })
                  }
                />
                {block.props.mode === 'progress' ? '%' : '점'}
              </label>
            ) : (
              <strong className="rounded-lg bg-background px-3 py-1 text-primary">
                {value}
                {block.props.mode === 'progress' ? '%' : '점'}
              </strong>
            )}
          </div>
          {block.props.mode === 'progress' && (
            <progress
              className="mt-3 h-2 w-full accent-primary"
              value={value}
              max={100}
              aria-label="진도율"
            />
          )}
        </div>
      );
    },
  },
);
