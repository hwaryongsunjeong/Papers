'use client';

import { useState, type SyntheticEvent } from 'react';

import { useStored } from '@/features/workspace/hooks/useStored';
import {
  templateCatalog,
  templateId,
} from '@/features/catalog/utils/templateCatalog';

import { type CustomTemplate } from '@/features/catalog/utils/customTemplates';
import type { Doc } from '@/features/documents/utils/document';
import {
  initialReviewMembers,
  type ReviewMember,
} from '@/features/documents/__fixtures__/reviewMembers';

export function useEditorSidebarState({
  base,
  space,
  doc,
  update,
  custom,
  tab,
  setTab,
  applyTemplate,
  insertBlock,
}: {
  base: string;
  space: string;
  doc: Doc;
  update: (change: Partial<Doc>) => boolean;
  custom: CustomTemplate[];
  tab: string;
  setTab: (value: string) => void;
  applyTemplate: (id: string) => void;
  insertBlock: (name: string) => void;
  initialPreview?: string;
}) {
  const [members] = useStored<ReviewMember[]>(
    base + '/members',
    initialReviewMembers,
  );
  const [stars] = useStored<string[]>(
    space + 'templates',
    space === 'demo' ? ['weekly-report'] : [],
  );
  const starIds = stars.map(templateId);
  const [query, setQuery] = useState('');
  const [filter, setFilter] = useState('');
  const [preview, setPreview] = useState('');
  const [anchor, setAnchor] = useState({ left: 0, top: 0 });
  const showPreview = (id: string, event: SyntheticEvent<HTMLElement>) => {
    const rect = event.currentTarget.getBoundingClientRect();
    setAnchor({
      left: Math.max(8, rect.left - 324),
      top: Math.max(8, Math.min(rect.top, window.innerHeight - 340)),
    });
    setPreview(id);
  };
  const [personPicker, setPersonPicker] = useState<'reviewer' | 'cc' | null>(
    null,
  );
  const [personDraft, setPersonDraft] = useState<string[]>([]);
  const [personQuery, setPersonQuery] = useState('');
  const choices =
    personPicker === 'reviewer'
      ? members.filter((m) => m.role === '팀장')
      : members;
  const items = [
    ...templateCatalog
      .filter(
        (item) =>
          item.scope === '공통' ||
          item.scope ===
            (space === 'lab'
              ? 'LAB팀'
              : space === 'service'
                ? '서비스팀'
                : item.scope),
      )
      .map((item) => ({ ...item, custom: false })),
    ...custom.map((item) => ({
      ...item,
      kind: '내 템플릿',
      label: '내 템플릿',
      uses: 0,
      author: '이승열',
      color: '#6E44E0',
      background: '#F1ECFE',
      usable: true,
      custom: true,
      previewSections:
        item.sections?.map((s) => s.heading).filter(Boolean) ?? [],
    })),
  ];
  const matchesFilter = (item: (typeof items)[number], value: string) =>
    value === 'My Templates'
      ? item.custom || (space === 'demo' && item.author === '이승열')
      : value === 'Popular'
        ? item.uses >= 20
        : value === '즐겨찾기'
          ? starIds.includes(item.id)
          : true;
  const filtered = items.filter(
    (item) =>
      [item.name, item.description, item.label]
        .join(' ')
        .toLocaleLowerCase()
        .includes(query.trim().toLocaleLowerCase()) &&
      matchesFilter(item, filter),
  );
  const groups = [...new Set(filtered.map((item) => item.label))];
  const selectedPreview = items.find(
    (item) => item.id === preview || item.name === preview,
  );
  const openPeople = (kind: 'reviewer' | 'cc') => {
    setPersonDraft(
      kind === 'reviewer' ? (doc.reviewer ? [doc.reviewer] : []) : [...doc.cc],
    );
    setPersonQuery('');
    setPersonPicker(kind);
  };

  return {
    base,
    space,
    doc,
    update,
    custom,
    tab,
    setTab,
    applyTemplate,
    insertBlock,
    members,
    stars,
    starIds,
    query,
    setQuery,
    filter,
    setFilter,
    preview,
    setPreview,
    anchor,
    setAnchor,
    showPreview,
    personPicker,
    setPersonPicker,
    personDraft,
    setPersonDraft,
    personQuery,
    setPersonQuery,
    choices,
    items,
    matchesFilter,
    filtered,
    groups,
    selectedPreview,
    openPeople,
  };
}
export type EditorSidebarState = ReturnType<typeof useEditorSidebarState>;
