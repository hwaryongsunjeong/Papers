import { marketingClassNames } from '@/features/marketing/components/marketingStyles';

import {
  EditorPanel,
  EditorColumn,
  EditorColumns,
  EditorDecision,
  EditorStatus,
} from '@/features/editor/components/EditorBlocks';
import { BlockNoteSchema } from '@blocknote/core';
import { chartBlock } from './ChartBlock';
import { educationMetric } from './EducationMetric';
import { createReactBlockSpec } from '@blocknote/react';
import { CircleCheck, FileText, Info, TriangleAlert } from 'lucide-react';

const panelTones = {
  info: { name: '정보 패널', icon: Info },
  note: { name: '노트 패널', icon: FileText },
  success: { name: '성공 패널', icon: CircleCheck },
  warning: { name: '경고 패널', icon: TriangleAlert },
};
const panel = createReactBlockSpec(
  {
    type: 'pbPanel',
    content: 'none',
    layoutOnly: true,
    propSchema: {
      tone: { default: 'info', values: ['info', 'note', 'success', 'warning'] },
    },
  },
  {
    renderFrame: ({ block, slotRef, editor }) => {
      const { icon: Icon } = panelTones[block.props.tone];
      return (
        <EditorPanel>
          <div
            data-tone={block.props.tone}
            className={marketingClassNames('group relative')}
          >
            {editor.isEditable && (
              <div
                contentEditable={false}
                className={
                  'absolute right-0 -top-9 z-20 invisible group-hover:visible group-focus-within:visible'
                }
              >
                <select
                  aria-label="패널 종류"
                  className={
                    'rounded-lg border border-[#E7E7EA] bg-white px-2 py-1 text-xs text-[#18181B] shadow-sm'
                  }
                  value={block.props.tone}
                  onChange={(event) =>
                    editor.updateBlock(block, {
                      props: {
                        tone: event.target.value as typeof block.props.tone,
                      },
                    })
                  }
                >
                  {Object.entries(panelTones).map(([tone, item]) => (
                    <option key={tone} value={tone}>
                      {item.name}
                    </option>
                  ))}
                </select>
              </div>
            )}
            <span contentEditable={false}>
              <Icon size={18} aria-hidden />
            </span>
            <div ref={slotRef} />
          </div>
        </EditorPanel>
      );
    },
  },
);
const column = createReactBlockSpec(
  {
    type: 'pbColumn',
    content: 'none',
    layoutOnly: true,
    placeable: 'namedOnly',
    propSchema: {},
  },
  {
    renderFrame: ({ slotRef }) => (
      <EditorColumn>
        <div className={''} ref={slotRef} />
      </EditorColumn>
    ),
  },
);
const columns = createReactBlockSpec(
  {
    type: 'pbColumns',
    content: 'none',
    layoutOnly: true,
    propSchema: {
      ratio: { default: 'equal', values: ['equal', 'left', 'right'] },
    },
    children: { allow: ['pbColumn'], min: 2, dissolve: false },
  },
  {
    renderFrame: ({ block, editor, slotRef }) => (
      <div className={marketingClassNames('group relative')}>
        {editor.isEditable && (
          <div
            contentEditable={false}
            className={
              'absolute right-0 -top-9 z-20 invisible group-hover:visible group-focus-within:visible'
            }
          >
            <select
              aria-label="2단 너비"
              value={block.props.ratio}
              className={
                'rounded-lg border border-[#E7E7EA] bg-white px-2 py-1 text-xs text-[#18181B] shadow-sm'
              }
              onChange={(event) =>
                editor.updateBlock(block, {
                  props: {
                    ratio: event.target.value as typeof block.props.ratio,
                  },
                })
              }
            >
              <option value="equal">같은 너비</option>
              <option value="left">왼쪽 좁게</option>
              <option value="right">오른쪽 좁게</option>
            </select>
          </div>
        )}
        <EditorColumns>
          <div data-ratio={block.props.ratio} className={''} ref={slotRef} />
        </EditorColumns>
      </div>
    ),
  },
);
const decision = createReactBlockSpec(
  { type: 'pbDecision', content: 'inline', propSchema: {} },
  {
    render: ({ contentRef }) => (
      <EditorDecision>
        <div className={''}>
          <span contentEditable={false}>결정</span>
          <div ref={contentRef} />
        </div>
      </EditorDecision>
    ),
  },
);
const status = createReactBlockSpec(
  {
    type: 'pbStatus',
    content: 'none',
    propSchema: {
      value: {
        default: '진행 중',
        values: ['진행 중', '완료', '보류', '검토대기', '반려'],
      },
    },
  },
  {
    render: ({ block, editor }) => (
      <EditorStatus>
        <span
          className={''}
          data-status={block.props.value}
          contentEditable={false}
        >
          {editor.isEditable ? (
            <select
              aria-label="상태 라벨"
              value={block.props.value}
              onChange={(e) =>
                editor.updateBlock(block, {
                  props: { value: e.target.value as typeof block.props.value },
                })
              }
            >
              {['진행 중', '완료', '보류', '검토대기', '반려'].map((value) => (
                <option key={value}>{value}</option>
              ))}
            </select>
          ) : (
            block.props.value
          )}
        </span>
      </EditorStatus>
    ),
  },
);

export const editorSchema = BlockNoteSchema.create().extend({
  blockSpecs: {
    pbChart: chartBlock(),
    educationMetric: educationMetric(),
    pbPanel: panel(),
    pbColumns: columns(),
    pbColumn: column(),
    pbDecision: decision(),
    pbStatus: status(),
  },
});
export type EditorBlock = typeof editorSchema.PartialBlock;
