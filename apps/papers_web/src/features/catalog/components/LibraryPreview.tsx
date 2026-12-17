import { catalogClassNames } from '@/features/catalog/components/catalogStyles';
import { FavoriteStar } from '@/components/common/FavoriteStar';

import { WorkspaceChip } from '@/features/workspace/components/WorkspacePrimitives';
import Link from 'next/link';
import { useEffect, useRef } from 'react';
import { Copy, X } from 'lucide-react';
import { Button } from '@/components/ui';
import { LibraryDocumentPreview } from '@/features/catalog/components/LibraryDocumentPreview';
import type { TemplateContent } from '@/features/catalog/utils/customTemplates';
export function LibraryPreview({
  name,
  busy = false,
  onUse,
  onCreate,
  description,
  content,
  template,
  starred,
  toggleStar,
  onClose,
  href,
  onEdit,
  onDelete,
  onDuplicate,
  disabledReason,
  label,
  color,
  background,
  recommended = false,
}: {
  name: string;
  busy?: boolean;
  onUse?: () => void;
  onCreate?: () => void;
  description: string;
  content: TemplateContent;
  template: boolean;
  starred: boolean;
  toggleStar: () => void;
  onClose: () => void;
  href: string;
  onEdit?: () => void;
  onDelete?: () => void;
  onDuplicate: () => void;
  disabledReason?: string;
  label: string;
  color?: string;
  background?: string;
  recommended?: boolean;
}) {
  const panel = useRef<HTMLElement>(null);
  useEffect(() => {
    const grid = panel.current?.parentElement;
    if (
      !recommended &&
      grid &&
      getComputedStyle(grid).gridTemplateColumns.split(' ').length === 1
    )
      panel.current?.scrollIntoView({
        block: 'start',
        behavior: window.matchMedia('(prefers-reduced-motion:reduce)').matches
          ? 'instant'
          : 'smooth',
      });
  }, [name, recommended]);
  return (
    <aside
      style={{ background: '#f8f9fb', borderRadius: 12 }}
      ref={panel}
      className={catalogClassNames('libraryPreview')}
      aria-label={name + ' 미리보기'}
    >
      <div className={catalogClassNames('libraryPreviewNav')}>
        <WorkspaceChip>
          <span className={'chip'} style={{ color, background }}>
            {label}
          </span>
        </WorkspaceChip>
        <div>
          <Button
            disabled={busy}
            variant="ghost"
            size="icon"
            aria-label={name + ' 복제'}
            onClick={onDuplicate}
          >
            <Copy />
          </Button>
          <Button
            disabled={busy}
            variant="ghost"
            size="icon"
            className={catalogClassNames(starred ? 'isStarred' : '')}
            aria-label="즐겨찾기"
            aria-pressed={starred}
            onClick={toggleStar}
          >
            <FavoriteStar active={starred} />
          </Button>
          {!recommended && (
            <Button
              disabled={busy}
              variant="ghost"
              size="icon"
              aria-label="미리보기 닫기"
              onClick={onClose}
            >
              <X />
            </Button>
          )}
        </div>
      </div>
      {recommended && (
        <small className={catalogClassNames('libraryRecommendation')}>
          추천 {template ? '템플릿' : '블록'}
        </small>
      )}
      <h2>{name}</h2>
      <p>{description}</p>
      <div className={catalogClassNames('libraryPreviewActions')}>
        {disabledReason ? (
          <p className={catalogClassNames('libraryPermissionNotice')}>
            {disabledReason}
          </p>
        ) : (
          <Button asChild disabled={busy}>
            <Link
              href={href}
              onClick={(e) => {
                if (onCreate) {
                  e.preventDefault();
                  onCreate();
                }
                onUse?.();
              }}
            >
              {template ? '템플릿 사용' : '블록 사용'}
            </Link>
          </Button>
        )}
        {onEdit && (
          <Button variant="outline" disabled={busy} onClick={onEdit}>
            템플릿 편집
          </Button>
        )}
        {onDelete && (
          <Button variant="ghost" disabled={busy} onClick={onDelete}>
            양식 삭제
          </Button>
        )}
      </div>
      <small className={catalogClassNames('libraryPreviewCaption')}>
        미리보기
      </small>
      <div className={catalogClassNames('libraryPreviewBody')}>
        <LibraryDocumentPreview name={name} content={content} />
      </div>
    </aside>
  );
}
