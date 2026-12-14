import { templateDocument } from '@/features/editor/utils/editorContent';
import type { Doc } from '@/features/documents/utils/document';

export type TemplateContent = Pick<Doc, 'body' | 'sections'>;
export type CustomTemplate = TemplateContent & {
  id: string;
  serverVersion?: number;
  kind?: 'template' | 'block';
  name: string;
  description: string;
};

export function normalizeTemplates(
  items: (string | CustomTemplate)[],
): CustomTemplate[] {
  return items.map((item) =>
    typeof item === 'string'
      ? {
          id: 'custom:' + item,
          name: item,
          description: '직접 만든 문서 양식이에요.',
          ...templateDocument(item),
        }
      : item,
  );
}

/** 직접 만든 템플릿 하나를 뺀다. 이미 그 양식으로 쓴 문서 본문은 바뀌지 않는다. */
export function withoutTemplate(items: CustomTemplate[], id: string) {
  return items.filter((item) => item.id !== id);
}

export function customTemplate(items: CustomTemplate[], value: string) {
  return items.find((item) => item.id === value || item.name === value);
}

export function libraryContent(
  value: string,
  items: CustomTemplate[] = [],
): TemplateContent {
  const custom = customTemplate(items, value);
  return custom
    ? { body: custom.body, sections: custom.sections }
    : templateDocument(value);
}
