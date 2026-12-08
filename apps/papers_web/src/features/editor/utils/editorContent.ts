import {
  educationBlockContent,
  educationTemplateContent,
} from '@/features/catalog/utils/educationSeed';
import { authoredTemplates } from '@/features/catalog/utils/authoredTemplates';
import { reusableBlockContent } from '@/features/catalog/utils/reusableBlocks';
import { industryContent } from '@/features/catalog/utils/industryContent';
import { findTemplate } from '@/features/catalog/utils/templateCatalog';
import type { EditorBlock as PartialBlock } from '@/features/editor/components/editorSchema';
import {
  blocks,
  blockSamples,
  defaultBody,
} from '@/features/workspace/__fixtures__/fixtures';

export function blockContent(name: string): PartialBlock[] {
  const education = educationBlockContent(name);
  if (education) return education;
  const reusable = reusableBlockContent(name);
  if (reusable) return reusable;
  const text = blockSamples[blocks.indexOf(name)] || name;
  switch (name) {
    case '체크리스트':
      return [
        {
          type: 'checkListItem',
          content: '콘텐츠 검수',
          props: { checked: true },
        },
        { type: 'checkListItem', content: '퀴즈 정답·해설 확인' },
        { type: 'checkListItem', content: '리뷰어에게 제출' },
      ];
    case '표':
      return [
        {
          type: 'table',
          content: {
            type: 'tableContent',
            rows: [
              { cells: ['항목', '담당', '상태'] },
              { cells: ['강좌 공개', '정하린', '완료'] },
              { cells: ['학습 화면 개선', '안지호', '검토'] },
            ],
          },
        },
      ];
    case '2단 레이아웃':
      return [
        {
          type: 'pbColumns',
          children: ['문제 상황', '개선 결과'].map((title) => ({
            type: 'pbColumn',
            children: [
              { type: 'heading', props: { level: 3 }, content: title },
              { type: 'paragraph', content: '내용을 입력하세요.' },
            ],
          })),
        },
      ];
    case '결정 사항':
      return [
        { type: 'pbDecision', content: '콘텐츠 검수 후 강좌를 공개한다' },
      ];
    case '상태 라벨':
      return [{ type: 'pbStatus', props: { value: '진행 중' } }];
    case '인용':
      return [{ type: 'quote', content: text }];
    case '코드 블록':
      return [{ type: 'codeBlock', content: text + '\nstatus: ok' }];
    case '펼치기':
      return [
        {
          type: 'toggleListItem',
          content: '상세 로그 보기',
          children: [{ type: 'paragraph', content: '로그 내용을 입력하세요.' }],
        },
      ];
    default: {
      const tones = {
        '정보 패널': 'info',
        '노트 패널': 'note',
        '성공 패널': 'success',
        '경고 패널': 'warning',
      } as const;
      const tone = tones[name as keyof typeof tones];
      if (tone)
        return [
          {
            type: 'pbPanel',
            props: { tone },
            children: [{ type: 'paragraph', content: text }],
          },
        ];
      return [{ type: 'paragraph', content: text }];
    }
  }
}

export function templateContent(name: string) {
  const kind = findTemplate(name)?.kind ?? name;
  const headings: Record<string, string[]> = {
    '일간 보고': ['오늘 진행한 일', '이슈와 지원 요청', '내일 계획'],
    '성과 보고': ['목표', '주요 성과', '지표와 근거', '다음 계획'],
    '개선 보고': ['문제 상황', '원인 분석', '개선안', '검증 결과'],
    회의록: ['회의 정보', '안건', '논의 내용', '결정 사항', '후속 작업'],
    회고: ['잘된 점', '아쉬운 점', '배운 점', '다음 실행 항목'],
    '장애 대응 보고': [
      '장애 요약',
      '영향 범위',
      '대응 경과',
      '원인',
      '재발 방지',
    ],
    '업데이트 일정': ['목표', '변경 사항', '일정', '담당자', '위험 요소'],
    '유저 반응 모니터링': [
      '분석 기간',
      '주요 지표',
      '긍정 반응',
      '부정 반응',
      '대응 계획',
    ],
  };
  if (kind === '주간 보고') return defaultBody;
  return (headings[kind] || ['개요', '본문'])
    .map((h) => '## ' + h + '\n\n내용을 입력하세요.')
    .join('\n\n');
}

// Legacy previews support headings, pipe tables, bold and italic text.
// Build text nodes directly so angle brackets and comments remain literal text.
function inlineContent(text: string) {
  return text
    .split(
      /(?<![\p{L}\p{N}_\\*])(\*\*[^\s*](?:[^*\n]*[^\s*])?\*\*|\*[^\s*](?:[^*\n]*[^\s*])?\*)(?![\p{L}\p{N}_*])/gu,
    )
    .map((part, index) => {
      if (index % 2 === 0)
        return { type: 'text' as const, text: part, styles: {} };
      if (part.startsWith('**') && part.endsWith('**'))
        return {
          type: 'text' as const,
          text: part.slice(2, -2),
          styles: { bold: true },
        };
      if (part.startsWith('*') && part.endsWith('*'))
        return {
          type: 'text' as const,
          text: part.slice(1, -1),
          styles: { italic: true },
        };
      return { type: 'text' as const, text: part, styles: {} };
    });
}

function legacyLine(line: string): PartialBlock {
  if (line.startsWith('- '))
    return { type: 'bulletListItem', content: inlineContent(line.slice(2)) };
  if (line.startsWith('> '))
    return { type: 'quote', content: inlineContent(line.slice(2)) };
  return { type: 'paragraph', content: inlineContent(line) };
}

export function legacyBlocks(body: string): PartialBlock[] {
  return body.split(/\n\s*\n/).flatMap((part): PartialBlock[] => {
    const [heading, ...lines] = part.split('\n');
    const isHeading = /^(\d+\.|#{1,6} )/.test(heading);
    const startsWithTableRow = heading.includes('|');
    const tableLines = startsWithTableRow ? [heading, ...lines] : lines;
    if (lines.length && tableLines.every((line) => line.includes('|'))) {
      const cells = tableLines.map((line) =>
        line.split('|').map((cell) => inlineContent(cell.trim())),
      );
      const width = Math.max(...cells.map((row) => row.length));
      return [
        ...(!startsWithTableRow
          ? [
              {
                type: 'heading' as const,
                props: { level: 2 as const },
                content: inlineContent(heading.replace(/^#+ /, '')),
              },
            ]
          : []),
        {
          type: 'table',
          content: {
            type: 'tableContent',
            rows: cells.map((row) => ({
              cells: Array.from({ length: width }, (_, i) => row[i] ?? []),
            })),
          },
        },
      ];
    }
    if (isHeading)
      return [
        {
          type: 'heading',
          props: { level: 2 },
          content: inlineContent(heading.replace(/^#+ /, '')),
        },
        ...lines.map(legacyLine),
      ];
    return [heading, ...lines].map(legacyLine);
  });
}

export function contentText(content: unknown): string {
  if (typeof content === 'string') return content;
  if (Array.isArray(content)) return content.map(contentText).join('');
  if (!content || typeof content !== 'object') return '';
  if ('text' in content && typeof content.text === 'string')
    return content.text;
  if ('content' in content) return contentText(content.content);
  return '';
}

export function blocksToBody(blocks: PartialBlock[]): string {
  return blocks
    .map((block) => {
      const text =
        block.type === 'pbStatus'
          ? (block.props?.value ?? '진행 중')
          : block.type === 'table' && block.content
            ? block.content.rows
                .map((row) => row.cells.map(contentText).join(' | '))
                .join('\n')
            : contentText(block.content);
      const children = block.children?.length
        ? '\n' + blocksToBody(block.children)
        : '';
      return text + children;
    })
    .join('\n\n');
}

export function documentContent(blocks: PartialBlock[]) {
  const sections: { heading: string; blocks: PartialBlock[] }[] = [];
  for (const block of blocks) {
    if (!sections.length || block.type === 'heading') {
      sections.push({
        heading: block.type === 'heading' ? contentText(block.content) : '',
        blocks: [],
      });
    }
    sections[sections.length - 1].blocks.push(block);
  }
  return { body: blocksToBody(blocks), sections };
}

export function templateDocument(name: string) {
  return documentContent(
    educationTemplateContent(name) ??
      industryContent(name) ??
      authoredTemplates[findTemplate(name)?.id ?? name]?.() ??
      legacyBlocks(templateContent(name)),
  );
}
