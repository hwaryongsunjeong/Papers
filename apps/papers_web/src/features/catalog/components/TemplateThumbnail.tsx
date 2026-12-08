import { catalogClassNames } from '@/features/catalog/components/catalogStyles';

import {
  WorkspaceMiniTable,
  WorkspaceMiniColumns,
  WorkspaceMiniCode,
  WorkspaceAuthoredThumb,
} from '@/features/workspace/components/WorkspaceGallery';
import Image from 'next/image';
import type { CSSProperties } from 'react';
import type { EditorBlock } from '@/features/editor/components/editorSchema';
import type { TemplateContent } from '@/features/catalog/utils/customTemplates';
import { contentText } from '@/features/editor/utils/editorContent';

function MiniBlock({ block }: { block: EditorBlock }) {
  const text = contentText(block.content);
  const children = block.children?.map((child, i) => (
    <MiniBlock key={i} block={child} />
  ));
  if (block.type === 'educationMetric')
    return (
      <div className="my-2 rounded-lg border border-border p-2">
        <b>{block.props?.label}</b>
        <span className="float-right">
          {block.props?.value ?? 0}
          {block.props?.mode === 'score' ? '점' : '%'}
        </span>
        {block.props?.mode !== 'score' && (
          <progress
            className="mt-1 h-1 w-full accent-primary"
            max={100}
            value={block.props?.value ?? 0}
          />
        )}
      </div>
    );
  if (block.type === 'heading')
    return <b className={catalogClassNames('miniHeading')}>{text}</b>;
  if (block.type === 'table')
    return (
      <WorkspaceMiniTable>
        <table className={catalogClassNames('miniTable')}>
          <tbody>
            {block.content?.rows.slice(0, 5).map((row, i) => (
              <tr key={i}>
                {row.cells.slice(0, 6).map((cell, j) => (
                  <td key={j}>{contentText(cell).trim() || '—'}</td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </WorkspaceMiniTable>
    );
  if (block.type === 'image' && block.props?.url)
    return (
      <Image
        unoptimized
        width={320}
        height={320}
        className={catalogClassNames('miniImage')}
        src={block.props?.url}
        alt=""
        loading="lazy"
      />
    );
  if (block.type === 'pbColumns')
    return (
      <WorkspaceMiniColumns>
        <div className={catalogClassNames('miniColumns')}>{children}</div>
      </WorkspaceMiniColumns>
    );
  if (block.type === 'pbColumn')
    return <div className={catalogClassNames('miniColumn')}>{children}</div>;
  if (block.type === 'pbPanel')
    return (
      <div
        className={catalogClassNames(
          `miniPanel miniPanel-${block.props?.tone ?? 'info'}`,
        )}
      >
        {children}
      </div>
    );
  if (block.type === 'checkListItem')
    return (
      <div className={catalogClassNames('miniCheck')}>
        <span>{block.props?.checked ? '✓' : '□'}</span>
        <span>{text}</span>
      </div>
    );
  if (block.type === 'quote')
    return (
      <blockquote className={catalogClassNames('miniQuote')}>{text}</blockquote>
    );
  if (block.type === 'codeBlock')
    return (
      <WorkspaceMiniCode>
        <pre className={catalogClassNames('miniCode')}>{text}</pre>
      </WorkspaceMiniCode>
    );
  if (block.type === 'pbStatus')
    return (
      <span className={catalogClassNames('miniStatus')}>
        {block.props?.value}
      </span>
    );
  if (block.type === 'bulletListItem' || block.type === 'numberedListItem')
    return (
      <div className={catalogClassNames('miniList')}>
        {block.type === 'numberedListItem' ? '1.' : '•'} {text}
        {children}
      </div>
    );
  return (
    <div className={catalogClassNames('miniParagraph')}>
      {text}
      {children}
    </div>
  );
}

/** Render the authored document in order; do not replace it with a generic skeleton. */
export function TemplateThumbnail({
  content,
  name,
  tone,
}: {
  content: TemplateContent;
  name: string;
  tone: string;
}) {
  const blocks = content.sections?.flatMap((section) => section.blocks) ?? [];
  return (
    <WorkspaceAuthoredThumb>
      <div
        className={catalogClassNames('templateThumb authoredThumb')}
        style={{ '--thumb-tone': tone } as CSSProperties}
      >
        <strong className={catalogClassNames('thumbTitle')}>{name}</strong>
        <div className={catalogClassNames('miniDocument')}>
          {blocks.slice(0, 12).map((block, i) => (
            <MiniBlock key={i} block={block} />
          ))}
        </div>
      </div>
    </WorkspaceAuthoredThumb>
  );
}
