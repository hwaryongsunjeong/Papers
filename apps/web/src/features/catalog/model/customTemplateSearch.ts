import {
  normalizeTemplates,
  type CustomTemplate,
} from '@/features/catalog/model/customTemplates';

export function customTemplateSearchEntries(
  spaces: readonly string[],
  read: (key: string) => string | null,
) {
  return spaces.flatMap((spaceId) => {
    try {
      const stored: unknown = JSON.parse(
        read('pb-ui-' + spaceId + '/custom-templates') ?? '[]',
      );
      if (!Array.isArray(stored)) return [];
      const valid = stored.filter(
        (item): item is string | CustomTemplate =>
          typeof item === 'string' ||
          (item !== null &&
            typeof item === 'object' &&
            typeof item.id === 'string' &&
            typeof item.name === 'string' &&
            typeof item.description === 'string' &&
            typeof item.body === 'string'),
      );
      return normalizeTemplates(valid).map((item) => ({
        kind: '템플릿',
        title: item.name,
        url:
          '/spaces/' +
          encodeURIComponent(spaceId) +
          '/templates?q=' +
          encodeURIComponent(item.id),
        snippet: item.description,
        status: '',
        spaceId,
        date: 0,
        searchText: [item.id, item.name, item.description].join(' '),
      }));
    } catch {
      return [];
    }
  });
}
