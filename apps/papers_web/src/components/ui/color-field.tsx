'use client';
import { Check } from 'lucide-react';
import { Input } from './input';
import { cn } from '@/lib/utils';

const colors = [
  ['버건디', '#7a1f2e'],
  ['장미', '#b54d6a'],
  ['오렌지', '#bd692b'],
  ['황토', '#a77818'],
  ['초록', '#3b8063'],
  ['청록', '#419d8b'],
  ['파랑', '#516fd1'],
  ['보라', '#8665b5'],
];

/** Named swatches and a keyboard-editable hex value share the same form field. */
export function ColorField({
  value,
  onChange,
}: {
  value: string;
  onChange: (value: string) => void;
}) {
  const valid = /^#[\da-f]{6}$/i.test(value);
  return (
    <fieldset className="m-0 min-w-0 space-y-3 border-0 p-0">
      <legend className="mb-3 p-0 text-xs font-medium">색상</legend>
      <div className="grid grid-cols-8 gap-2">
        {colors.map(([name, color]) => (
          <button
            key={color}
            type="button"
            aria-label={`${name} 색상`}
            aria-pressed={value.toLowerCase() === color}
            onClick={() => onChange(color)}
            className={cn(
              'grid aspect-square w-full place-items-center rounded-full border-[3px] border-white text-white ring-1 ring-border transition-shadow hover:ring-2 hover:ring-muted-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary',
              value.toLowerCase() === color && 'ring-2 ring-foreground',
            )}
            style={{ background: color }}
          >
            {value.toLowerCase() === color && (
              <Check size={15} strokeWidth={2.5} />
            )}
          </button>
        ))}
      </div>
      <label className="flex items-center gap-3 rounded-lg bg-muted/50 px-3 py-2">
        <span
          className="size-5 shrink-0 rounded-md border border-black/10"
          style={{ background: valid ? value : 'transparent' }}
          aria-hidden
        />
        <span className="shrink-0 text-xs text-muted-foreground">
          직접 입력
        </span>
        <Input
          aria-label="색상 코드"
          value={value}
          onChange={(e) => onChange(e.target.value)}
          pattern="#[0-9a-fA-F]{6}"
          title="#으로 시작하는 6자리 색상 코드를 입력하세요."
          required
          maxLength={7}
          spellCheck={false}
          className="min-w-0 border-0 bg-transparent px-0 text-right font-mono uppercase shadow-none"
        />
      </label>
    </fieldset>
  );
}
