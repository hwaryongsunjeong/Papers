import { findTemplate } from '@/features/catalog/utils/templateCatalog';
import { useStored } from '@/features/workspace/hooks/useStored';
import { useEffect } from 'react';
import { useCustomTemplates } from '@/features/catalog/hooks/useCustomTemplates';
import {
  normalizeTemplates,
  type CustomTemplate,
} from '@/features/catalog/utils/customTemplates';
import { load, save } from '@/features/workspace/__fixtures__/fixtures';
import type { Doc } from '../utils/document';
import { createDocument } from '../__fixtures__/createDocument';
export function useDocument(
  space: string,
  id: string,
  params: Record<string, string> = {},
) {
  const [templates] = useCustomTemplates(space);
  const [blocks] = useCustomTemplates(space, 'blocks');
  const custom = [...templates, ...blocks];
  const template = params.template;
  const block = params.block;
  const templateBlocked = findTemplate(template ?? '')?.usable === false;
  useEffect(() => {
    if ((!template && !block) || templateBlocked) return;
    const key = space + '/docs/' + id;
    const legacyKey = space + '/docs/' + encodeURIComponent(id);
    if (load<Doc | null>(key, null) || load<Doc | null>(legacyKey, null))
      return;
    // Read the latest template at write time, including during hydration.
    const latest = normalizeTemplates(
      load<(string | CustomTemplate)[]>(space + '/custom-templates', []),
    );
    const initial = createDocument(
      space,
      id,
      { ...(template ? { template } : {}), ...(block ? { block } : {}) },
      latest,
    );
    save(key, initial);
  }, [space, id, template, block, templateBlocked]);
  const [doc, persist] = useStored(
    space + '/docs/' + id,
    createDocument(space, id, templateBlocked ? {} : params, custom),
    space + '/docs/' + encodeURIComponent(id),
  );
  return [doc, templateBlocked ? () => false : persist] as const;
}
