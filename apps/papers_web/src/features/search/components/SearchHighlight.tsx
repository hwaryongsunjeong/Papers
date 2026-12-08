'use client';
import { searchClassNames } from '@/features/search/components/searchStyles';

export function highlight(text: string, query: string) {
  if (!query) return text;
  const escaped = query.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  return text.split(new RegExp('(' + escaped + ')', 'gi')).map((part, i) =>
    i % 2 ? (
      <strong className={searchClassNames('searchMatch')} key={i}>
        {part}
      </strong>
    ) : (
      part
    ),
  );
}
