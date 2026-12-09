import type { ComponentProps } from 'react';
import { Input } from '@/components/ui';
export function ProfileField(
  props: Omit<ComponentProps<'label'>, 'className'>,
) {
  return (
    <label
      className="grid gap-2 text-sm font-medium text-foreground"
      {...props}
    />
  );
}
export function ProfileInput(
  props: Omit<ComponentProps<typeof Input>, 'className'>,
) {
  return (
    <Input
      className="h-10 border-0 bg-white text-sm text-foreground shadow-none"
      {...props}
    />
  );
}
