import { findIndustryTemplate } from '@/features/catalog/model/industryTemplates';
import { authoredTemplates } from '@/features/catalog/model/authoredTemplates';
import type { EditorBlock } from '@/features/editor/components/editorSchema';

export function industryContent(value: string): EditorBlock[] | undefined {
  const item = findIndustryTemplate(value);
  return item ? authoredTemplates[item.id]?.() : undefined;
}
