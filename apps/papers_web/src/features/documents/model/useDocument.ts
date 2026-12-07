import { findTemplate } from '@/features/catalog/model/templateCatalog';
import {
  blockContent,
  documentContent,
  legacyBlocks,
} from '@/features/editor/model/editorContent';
import type { EditorBlock as PartialBlock } from '@/features/editor/components/editorSchema';
import { useStored } from '@/features/workspace/model/useStored';
import { useEffect } from 'react';
import { useCustomTemplates } from '@/features/catalog/model/useCustomTemplates';
import {
  customTemplate,
  libraryContent,
  normalizeTemplates,
  type CustomTemplate,
} from '@/features/catalog/model/customTemplates';
import { seedDocuments } from '@/features/documents/model/documentCatalog';
import {
  deliveredDocs,
  defaultBody,
  documentBodies,
  improvementComments,
  load,
  save,
} from '@/features/workspace/model/fixtures';
export type DocComment = {
  id: string;
  author: string;
  role: string;
  text: string;
  createdAt?: string;
  replyTo?: string;
  kind?: 'rejection';
};
export type Doc = {
  author?: string;
  title: string;
  body: string;
  sections?: { heading: string; blocks: PartialBlock[] }[];
  status: string;
  reviewer: string;
  priority: string;
  cc: string[];
  reason: string;
  history?: string[];
  comments: (string | DocComment)[];
  templateId?: string;
};
export function destinations(status: string) {
  if (status === '검토대기') return ['확정', '반려'];
  if (status === '작성한 문서' || status === '반려') return ['검토대기'];
  return [];
}

export function transition(
  doc: Doc,
  target: string,
  reviewer = doc.reviewer,
  reason = '',
): Doc | null {
  if (
    !destinations(doc.status).includes(target) ||
    (target === '검토대기' && !reviewer) ||
    (target === '반려' && !reason.trim())
  )
    return null;
  const history = doc.reason
    ? [...(doc.history ?? []), doc.reason]
    : doc.history;
  return {
    ...doc,
    status: target,
    reviewer,
    history,
    reason: target === '반려' ? reason.trim() : '',
    comments:
      target === '반려'
        ? [
            ...doc.comments,
            {
              id: crypto.randomUUID(),
              author: reviewer,
              role: '리뷰어',
              text: reason.trim(),
              kind: 'rejection',
              createdAt: new Date().toISOString(),
            },
          ]
        : doc.comments,
  };
}

export function createDocument(
  space: string,
  id: string,
  params: Record<string, string> = {},
  custom: CustomTemplate[] = [],
) {
  if (findTemplate(params.template ?? '')?.usable === false)
    throw new Error('자동 생성 템플릿으로 문서를 만들 수 없어요.');
  const seed = seedDocuments(space).find((doc) => doc.id === id);
  const delivered = deliveredDocs.find((d) => d.title === id);
  const improvement = space === 'demo' && id === '로딩 시간 최적화 개선 보고';
  const writeExample = space === 'demo' && id === 'demo';
  const exampleBody = `1. 이번 주 요약
겨울 이벤트 2차를 예정대로 열었고 참여율이 목표보다 6%p 높았다. 로딩 시간 개선안은 검토 중이며, 결제 오류 핫픽스는 12/1 점검 때 반영한다.

2. 주요 진행 사항
항목 | 담당 | 상태 | 비고
겨울 이벤트 2차 오픈 | 정하린 | 완료 | 참여율 34% · 목표 대비 +6%p
로딩 시간 최적화 | 안지호 | 검토대기 | 첫 화면 4.1초 → 2.6초
결제 오류 핫픽스 | 김민재 | 완료 | 12/1 정기 점검 때 반영
신규 시즌 밸런스 테스트 | 이서준 | 진행 중 | QA 1차 완료, 2차 12/3

3. 이슈 및 리스크
Steam 추천 비율이 82%로 지난주보다 4%p 떨어졌다. ‘최적화’와 ‘버그’ 속성의 부정 리뷰가 늘었는데, 저사양 기기 프레임 저하와 결제 오류 언급이 많다. 핫픽스 반영 뒤 다음 주 반응을 다시 확인한다.

4. 다음 주 계획`;
  const exampleBlocks = legacyBlocks(exampleBody);
  for (const block of exampleBlocks) {
    if (block.type !== 'table' || !block.content) continue;
    block.content.columnWidths = [218, 90, 124, 274];
    for (const [index, row] of block.content.rows.entries()) {
      if (!index) continue;
      const state = index === 2 ? '검토대기' : index === 4 ? '진행 중' : '완료';
      const color =
        state === '완료' ? 'green' : state === '검토대기' ? 'gray' : 'yellow';
      row.cells[2] = [
        {
          type: 'text',
          text: state,
          styles: { textColor: color, backgroundColor: color },
        },
      ];
    }
  }
  exampleBlocks.push({ type: 'paragraph', content: '' });
  const initial: Doc = {
    title:
      customTemplate(custom, params.template ?? '')?.name ||
      findTemplate(params.template ?? '')?.name ||
      params.template ||
      seed?.title ||
      delivered?.title ||
      (params.block ? '' : id === 'demo' ? '11월 5주차 주간 보고' : '새 문서'),
    ...(params.block
      ? customTemplate(custom, params.block)
        ? libraryContent(params.block, custom)
        : documentContent([
            ...blockContent(params.block),
            { type: 'paragraph', content: '' },
          ])
      : params.template
        ? libraryContent(params.template, custom)
        : writeExample
          ? documentContent(exampleBlocks)
          : {
              body: delivered?.body || documentBodies[id] || defaultBody,
            }),
    author:
      seed || delivered
        ? undefined
        : load<{ name: string }>('profile', { name: '이승열' }).name,
    status: seed?.status || (delivered ? '확정' : '작성한 문서'),
    reviewer: writeExample || improvement ? '김도윤' : '',
    priority: seed?.priority ?? '높음',
    cc: writeExample ? ['정하린', '정유나'] : improvement ? ['정하린'] : [],
    templateId: params.template
      ? (customTemplate(custom, params.template)?.id ??
        findTemplate(params.template)?.id ??
        params.template)
      : undefined,
    reason:
      seed?.status === '반려'
        ? '점검 결과에 대한 근거와 수치를 보완해 주세요.'
        : '',
    comments: improvement ? improvementComments : [],
  };
  return initial;
}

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
    if (save(key, initial)) window.dispatchEvent(new Event('pb-storage'));
  }, [space, id, template, block, templateBlocked]);
  const [doc, persist] = useStored(
    space + '/docs/' + id,
    createDocument(space, id, templateBlocked ? {} : params, custom),
    space + '/docs/' + encodeURIComponent(id),
  );
  return [doc, templateBlocked ? () => false : persist] as const;
}
