import Image from 'next/image';
import { FileText } from 'lucide-react';
import { findTemplate } from '../utils/templateCatalog';
import type { TemplateContent } from '../utils/customTemplates';
import thumbnails from '../utils/thumbnail-manifest.json';

/** Static captures of the real BlockNote preview, refreshed with the seed content. */
export function TemplateThumbnail({
  id,
  name,
}: {
  id?: string;
  name: string;
  content?: TemplateContent;
  tone?: string;
}) {
  const src = (thumbnails as Record<string, string>)[
    id ?? findTemplate(name)?.id ?? name
  ];
  return src ? (
    <Image
      src={src}
      alt={`${name} 본문 미리보기`}
      width={640}
      height={420}
      className="h-full w-full object-cover object-top"
      sizes="(min-width: 1500px) 200px, 240px"
    />
  ) : (
    <div className="flex h-full flex-col items-center justify-center gap-2 text-muted-foreground">
      <FileText size={24} strokeWidth={1.25} />
      <span className="text-[10px]">선택해서 본문 확인</span>
    </div>
  );
}
