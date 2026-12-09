'use client';
import { Select } from 'radix-ui';
import { Check, ChevronDown } from 'lucide-react';
import { cva } from 'class-variance-authority';

// surface: 놓이는 화면에 따라 모양이 다르다. 예전 전역 규칙이 트리거를 덮어쓰던 결과를 그대로 옮겼다.
// - shell: 셸 안([data-app-shell] button {color: inherit})
// - workspace: 워크스페이스 본문(workspace.css의 공통 button 규칙)
const trigger = cva(
  'group inline-flex min-w-44 items-center gap-2 border bg-white px-3.5 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary',
  {
    variants: {
      surface: {
        plain:
          'min-h-[42px] justify-between rounded-xl border-[#e6e6eb] py-2.5 text-caption text-[#393942]',
        shell:
          'min-h-[42px] justify-between rounded-xl border-[#e6e6eb] py-2.5 text-caption text-inherit',
        workspace:
          'min-h-[38px] justify-center rounded-[10px] border-border py-[7px] [font:inherit] text-foreground hover:bg-muted disabled:cursor-default disabled:opacity-48',
      },
    },
    defaultVariants: { surface: 'plain' },
  },
);
export function OptionSelect({
  value,
  onChange,
  options,
  label,
  placeholder = '선택해 주세요',
  disabled = false,
  surface,
}: {
  surface?: 'plain' | 'shell' | 'workspace';
  value: string;
  onChange: (value: string) => void;
  options: readonly { value: string; label: string; disabled?: boolean }[];
  label: string;
  placeholder?: string;
  disabled?: boolean;
}) {
  return (
    <Select.Root value={value} onValueChange={onChange} disabled={disabled}>
      <Select.Trigger aria-label={label} className={trigger({ surface })}>
        <Select.Value placeholder={placeholder} />
        <Select.Icon className="flex shrink-0 items-center justify-center self-center transition-transform duration-200 group-data-[state=open]:rotate-180 motion-reduce:transition-none">
          <ChevronDown size={14} />
        </Select.Icon>
      </Select.Trigger>
      <Select.Portal>
        <Select.Content
          position="popper"
          sideOffset={6}
          className="z-100 max-h-(--radix-select-content-available-height) w-(--radix-select-trigger-width) min-w-0 animate-in fade-in-0 zoom-in-97 slide-in-from-top-[6px] duration-[220ms] ease-[cubic-bezier(0.2,1.3,0.4,1)] overflow-auto rounded-xl border border-[#e6e6eb] bg-white p-1.5 text-[#393942] shadow-[0_12px_32px_#18181b18] motion-reduce:animate-none"
        >
          <Select.Viewport>
            {options.map((option) => (
              <Select.Item
                key={option.value}
                value={option.value}
                disabled={option.disabled}
                className="flex cursor-pointer items-center justify-between gap-2 rounded-lg px-3 py-2.5 text-caption outline-none data-disabled:pointer-events-none data-disabled:opacity-40 data-highlighted:bg-[#f6ecef] data-highlighted:text-primary"
              >
                <Select.ItemText className="min-w-0 flex-1 whitespace-nowrap">
                  {option.label}
                </Select.ItemText>
                <Select.ItemIndicator>
                  <Check size={14} />
                </Select.ItemIndicator>
              </Select.Item>
            ))}
          </Select.Viewport>
        </Select.Content>
      </Select.Portal>
    </Select.Root>
  );
}
