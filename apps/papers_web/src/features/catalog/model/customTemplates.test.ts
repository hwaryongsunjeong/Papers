import { expect, it } from 'vitest';
import {
  libraryContent,
  normalizeTemplates,
} from '@/features/catalog/model/customTemplates';
import { createDocument } from '@/features/documents/__fixtures__/createDocument';
import {
  blockContent,
  documentContent,
} from '@/features/editor/model/editorContent';

it('이름만 저장된 사용자 템플릿도 동일한 이름으로 다시 사용할 수 있다', () => {
  const items = normalizeTemplates(['나의 양식']);
  expect(items[0].id).toBe('custom:나의 양식');
  expect(libraryContent('나의 양식', items)).toEqual(
    libraryContent(items[0].id, items),
  );
});

it('사용자 템플릿 미리보기와 새 문서는 중첩 블록까지 같은 본문을 사용한다', () => {
  const content = documentContent(blockContent('2단 레이아웃'));
  const templates = [
    {
      id: 'custom:release',
      name: '출시 계획',
      description: '출시 점검',
      ...content,
    },
  ];
  const preview = libraryContent('custom:release', templates);
  const doc = createDocument(
    'demo',
    'fresh',
    { template: 'custom:release' },
    templates,
  );
  expect(doc.title).toBe('출시 계획');
  expect(doc.body).toBe(preview.body);
  expect(doc.sections).toEqual(preview.sections);
  const renamed = [{ ...templates[0], name: '개편된 출시 계획' }];
  expect(libraryContent('custom:release', renamed)).toEqual(preview);
});
