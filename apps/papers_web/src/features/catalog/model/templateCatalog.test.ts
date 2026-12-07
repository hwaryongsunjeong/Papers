import { expect, it } from 'vitest';
import {
  findTemplate,
  templateId,
  templateSearchText,
} from '@/features/catalog/model/templateCatalog';

it.each([
  ['회의록', '라이브 회의록'],
  ['회고', '패치 회고'],
  ['주간 보고', '주간 보고'],
  ['유저 반응 모니터링', '유저 반응 보고서'],
  ['장애 대응 보고', '버그 리포트 정리'],
])('기존 별표 이름 %s와 표시명 %s를 같은 ID로 연결한다', (legacy, name) => {
  expect(templateId(legacy)).toBe(templateId(name));
  const id = templateId(legacy);
  expect(findTemplate(id)?.name).toBe(name);
  expect(templateSearchText(id)).toContain(legacy);
  expect(templateSearchText(id)).toContain(name);
});

it('사용자 템플릿 이름은 그대로 보존한다', () => {
  expect(templateId('나의 출시 계획')).toBe('나의 출시 계획');
});
