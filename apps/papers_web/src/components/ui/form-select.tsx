'use client';
import {
  Children,
  isValidElement,
  Fragment,
  useState,
  type ReactNode,
} from 'react';
import { Select } from 'radix-ui';
import { Check, ChevronDown } from 'lucide-react';
import { cn } from '@/lib/utils';

const emptyValue = '__papers_empty_selection__';
function readOptions(
  children: ReactNode,
): { value: string; label: ReactNode; disabled?: boolean }[] {
  return Children.toArray(children).flatMap((child) => {
    if (
      !isValidElement<{
        children?: ReactNode;
        value?: string | number;
        disabled?: boolean;
      }>(child)
    )
      return [];
    if (child.type === Fragment) return readOptions(child.props.children);
    if (child.type !== 'option') return [];
    return [
      {
        value: String(child.props.value ?? ''),
        label: child.props.children,
        disabled: child.props.disabled,
      },
    ];
  });
}

/** Radix select with native form submission through its named control. */
export function FormSelect({
  children,
  value,
  defaultValue,
  onValueChange,
  name,
  wide,
  required,
  disabled,
  className,
  id,
  'aria-label': ariaLabel,
}: {
  children: ReactNode;
  value?: string;
  defaultValue?: string;
  onValueChange?: (value: string) => void;
  name?: string;
  wide?: boolean;
  required?: boolean;
  disabled?: boolean;
  className?: string;
  id?: string;
  'aria-label'?: string;
}) {
  const options = readOptions(children);
  const [internalValue, setInternalValue] = useState(
    defaultValue ?? options[0]?.value ?? '',
  );
  const current = value ?? internalValue;
  return (
    <Select.Root
      name={name}
      required={required}
      disabled={disabled}
      value={current || emptyValue}
      onValueChange={(next) => {
        const selected = next === emptyValue ? '' : next;
        setInternalValue(selected);
        onValueChange?.(selected);
      }}
    >
      <Select.Trigger
        id={id}
        aria-label={ariaLabel}
        data-slot="form-select"
        className={cn(
          'group inline-flex h-9 min-h-9 w-full min-w-0 items-center justify-between gap-2 rounded-lg border-0 bg-muted/60 px-3 py-0 text-xs text-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary disabled:opacity-50 [&>span:first-child]:truncate',
          className,
        )}
      >
        <Select.Value
          placeholder={
            options.find((option) => !option.value)?.label ?? '선택해 주세요'
          }
        />
        <Select.Icon className="flex shrink-0 items-center justify-center self-center transition-transform duration-200 group-data-[state=open]:rotate-180 motion-reduce:transition-none">
          <ChevronDown size={14} />
        </Select.Icon>
      </Select.Trigger>
      <Select.Portal>
        <Select.Content
          position="popper"
          sideOffset={4}
          collisionPadding={wide ? 12 : undefined}
          className={cn(
            'z-100 max-h-[min(280px,var(--radix-select-content-available-height))] w-(--radix-select-trigger-width) min-w-0 overflow-auto rounded-lg border-0 bg-white p-1 text-xs text-foreground shadow-lg',
            wide &&
              'w-max min-w-(--radix-select-trigger-width) max-w-[calc(100vw-24px)] [&_[role=option]>span:first-child]:flex-1 [&_[role=option]>span:first-child]:truncate',
          )}
        >
          <Select.Viewport>
            {options.map((option) => (
              <Select.Item
                key={option.value}
                value={option.value || emptyValue}
                disabled={option.disabled}
                className="flex cursor-pointer items-center justify-between gap-3 rounded-md px-3 py-2 outline-none data-highlighted:bg-muted data-disabled:opacity-40"
              >
                <Select.ItemText className="min-w-0 flex-1 break-words">
                  {option.label}
                </Select.ItemText>
                <Select.ItemIndicator>
                  <Check size={13} />
                </Select.ItemIndicator>
              </Select.Item>
            ))}
          </Select.Viewport>
        </Select.Content>
      </Select.Portal>
    </Select.Root>
  );
}
