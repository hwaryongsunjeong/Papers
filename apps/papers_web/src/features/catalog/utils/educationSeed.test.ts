import { describe, expect, it } from 'vitest';
import {
  educationBlocks,
  educationTemplates,
  educationTemplateContent,
  templatesForDepartment,
} from './educationSeed';
import { templateCatalog, findTemplate } from './templateCatalog';
describe('v8 교육 회사 양식', () => {
  it('활성 목록은 v8의 12종이며 게임사 양식은 기존 ID로만 복원한다', () => {
    expect(templateCatalog).toHaveLength(12);
    expect(JSON.stringify(templateCatalog)).not.toMatch(
      /게임|Steam|패치|플레이어/,
    );
    expect(findTemplate('user-reactions')?.usable).toBe(false);
  });
  it('부서별로 공통 + 소속 부서만 제공한다', () => {
    expect(templatesForDepartment('service')).toHaveLength(11);
    expect(templatesForDepartment('lab')).toHaveLength(7);
    expect(
      templatesForDepartment('service').some((t) => t.scope === 'LAB팀'),
    ).toBe(false);
  });
  it('모든 양식과 11종의 교육 블록이 실제 편집 가능한 콘텐츠를 가진다', () => {
    for (const t of educationTemplates)
      expect(
        educationTemplateContent(t.id)?.filter((b) => b.type === 'heading'),
      ).toHaveLength(t.previewSections.length);
    expect(educationBlocks).toHaveLength(11);
    for (const b of educationBlocks)
      expect(b.content().length).toBeGreaterThan(0);
    expect(
      JSON.stringify(educationTemplateContent('education-model-plan')),
    ).toContain('미정');
    expect(
      JSON.stringify(educationTemplateContent('education-course-report')),
    ).toContain('learner-001');
  });
});
