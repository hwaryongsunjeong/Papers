import { Checkbox as Check } from '@/components/ui/checkbox';
export function Checkbox({
  label,
  defaultChecked,
}: {
  label: string;
  defaultChecked?: boolean;
}) {
  return (
    <label className="inline-flex items-center gap-2 [&_input]:m-0 [&_input]:size-5 [&_input]:accent-primary">
      <Check defaultChecked={defaultChecked} className="size-5 border-solid" />
      {label}
    </label>
  );
}
