import { catalogClassNames } from '@/features/catalog/components/catalogStyles';
import { useEffect, useRef, useState } from 'react';
import { DynamicEditor } from '@/features/editor/components/DynamicEditor';
import type { TemplateContent } from '@/features/catalog/utils/customTemplates';

/** Fit a document-width canvas instead of squeezing columns into sidebar width. */
export function LibraryDocumentPreview({
  name,
  content,
}: {
  name: string;
  content: TemplateContent;
}) {
  const host = useRef<HTMLDivElement>(null);
  const [scale, setScale] = useState(0.5);
  useEffect(() => {
    const element = host.current;
    if (!element) return;
    const observer = new ResizeObserver(([entry]) => {
      if (entry.contentRect.width > 0)
        setScale(Math.min(1, entry.contentRect.width / 640));
    });
    observer.observe(element);
    return () => observer.disconnect();
  }, []);
  return (
    <div className={catalogClassNames('libraryDocumentViewport')} ref={host}>
      <div
        className={catalogClassNames('libraryPaper documentCanvas')}
        style={{ zoom: scale }}
      >
        <h3>{name}</h3>
        <DynamicEditor
          key={name}
          body={content.body}
          sections={content.sections}
        />
      </div>
    </div>
  );
}
