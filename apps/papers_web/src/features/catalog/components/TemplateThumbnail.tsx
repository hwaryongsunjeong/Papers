import Image from 'next/image';
import type { CSSProperties } from 'react';
import type { EditorBlock } from '@/features/editor/components/editorSchema';
import type { TemplateContent } from '@/features/catalog/model/customTemplates';
import { contentText } from '@/features/editor/model/editorContent';

function MiniBlock({ block }: { block: EditorBlock }) {
  const text = contentText(block.content);
  const children = block.children?.map((child, i) => (
    <MiniBlock key={i} block={child} />
  ));
  if (block.type === 'heading') return <b className="miniHeading">{text}</b>;
  if (block.type === 'table')
    return (
      <table className="miniTable">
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
    );
  if (block.type === 'image' && block.props?.url)
    return (
      <Image
        unoptimized
        width={320}
        height={320}
        className="miniImage"
        src={block.props?.url}
        alt=""
        loading="lazy"
      />
    );
  if (block.type === 'pbColumns')
    return <div className="miniColumns">{children}</div>;
  if (block.type === 'pbColumn')
    return <div className="miniColumn">{children}</div>;
  if (block.type === 'pbPanel')
    return (
      <div className={`miniPanel miniPanel-${block.props?.tone ?? 'info'}`}>
        {children}
      </div>
    );
  if (block.type === 'checkListItem')
    return (
      <div className="miniCheck">
        <span>{block.props?.checked ? '✓' : '□'}</span>
        <span>{text}</span>
      </div>
    );
  if (block.type === 'quote')
    return <blockquote className="miniQuote">{text}</blockquote>;
  if (block.type === 'codeBlock') return <pre className="miniCode">{text}</pre>;
  if (block.type === 'pbStatus')
    return <span className="miniStatus">{block.props?.value}</span>;
  if (block.type === 'bulletListItem' || block.type === 'numberedListItem')
    return (
      <div className="miniList">
        {block.type === 'numberedListItem' ? '1.' : '•'} {text}
        {children}
      </div>
    );
  return (
    <div className="miniParagraph">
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
    <div
      className="templateThumb authoredThumb"
      style={{ '--thumb-tone': tone } as CSSProperties}
    >
      <strong className="thumbTitle">{name}</strong>
      <div className="miniDocument">
        {blocks.slice(0, 12).map((block, i) => (
          <MiniBlock key={i} block={block} />
        ))}
      </div>
    </div>
  );
}
