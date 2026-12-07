import { useStored } from '@/features/workspace/model/useStored';
import {
  normalizeTemplates,
  type CustomTemplate,
} from '@/features/catalog/model/customTemplates';
export function useCustomTemplates(
  space: string,
  kind: 'templates' | 'blocks' = 'templates',
) {
  const [stored, save] = useStored<(string | CustomTemplate)[]>(
    space + '/custom-templates',
    [],
  );
  const all = normalizeTemplates(stored);
  const matches = (item: CustomTemplate) =>
    kind === 'blocks' ? item.kind === 'block' : item.kind !== 'block';
  return [
    all.filter(matches),
    (items: CustomTemplate[]) =>
      save([...all.filter((item) => !matches(item)), ...items]),
  ] as const;
}
