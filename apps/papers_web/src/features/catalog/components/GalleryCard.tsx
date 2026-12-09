import { FavoriteStar } from '@/components/common/FavoriteStar';
import { TemplateThumbnail } from './TemplateThumbnail';
import type { TemplateContent } from '../utils/customTemplates';
import { templateCatalog } from '@/features/workspace/__fixtures__/fixtures';
import { cn } from '@/lib/utils';

export function GalleryCard({
  id,
  content,
  name,
  template,
  choose,
  selected = false,
  starred = false,
  toggleStar,
  metadata,
}: {
  metadata?: { category: string; author: string };
  id?: string;
  content?: TemplateContent;
  name: string;
  template: boolean;
  index: number;
  choose: () => void;
  selected?: boolean;
  starred?: boolean;
  toggleStar?: () => void;
}) {
  const item = templateCatalog.find((item) => item.name === name);
  return (
    <div className="relative min-w-0">
      <button
        data-library-id={id ?? name}
        onClick={choose}
        aria-pressed={selected}
        className={cn(
          'flex h-full w-full flex-col items-stretch overflow-hidden rounded-xl border border-solid bg-white p-0 text-left transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary',
          selected ? 'border-primary' : 'border-border hover:border-brand-line',
        )}
      >
        <div
          className="aspect-[32/21] w-full shrink-0 overflow-hidden bg-muted/70 p-2"
          aria-hidden
        >
          <div className="h-full overflow-hidden rounded-t-md bg-white">
            <TemplateThumbnail
              id={id ?? name}
              name={name}
              content={content}
              liveFallback
            />
          </div>
        </div>
        <div className="grid w-full content-start gap-1.5 p-3 text-left">
          {template && (
            <span className="w-fit rounded-md bg-muted px-1.5 py-0.5 text-xs text-muted-foreground">
              {metadata?.category ?? item?.label ?? '내 템플릿'}
            </span>
          )}
          <h3 className="my-0 line-clamp-2 text-sm leading-snug font-semibold">
            {name}
          </h3>
          <span className="text-xs text-muted-foreground">
            {metadata?.author ??
              (template ? (item?.author ?? '내 양식') : 'Papers')}
          </span>
        </div>
      </button>
      {toggleStar && (
        <button
          type="button"
          className="absolute top-2 right-2 grid size-7 min-h-7 min-w-7 place-items-center rounded-full border-0 bg-white/90 p-0 text-muted-foreground shadow-sm"
          aria-label={name + ' 별표'}
          aria-pressed={starred}
          onClick={toggleStar}
        >
          <FavoriteStar active={starred} burst />
        </button>
      )}
    </div>
  );
}
