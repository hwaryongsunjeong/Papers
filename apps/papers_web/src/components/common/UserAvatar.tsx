import { marketingClassNames } from '@/features/marketing/components/marketingStyles';

import { homeClassNames } from '@/features/home/components/homeStyles';

import { WorkspaceStack } from '@/features/workspace/components/WorkspacePrimitives';
import { Avatar, AvatarImage, AvatarFallback } from '@/components/ui';
import { cn } from '@/lib/utils';
const names = ['이', '정', '김', '안', '박', '라'];
const colors = ['lee', 'jeong', 'kim', 'an', 'park', 'ra'];
export function UserAvatar({
  name,
  size = 'list',
  online = false,
  photo,
}: {
  name: string;
  size?: 'list' | 'profile' | 'group' | 'portrait' | 'editor' | 'stack';
  online?: boolean;
  photo?: string;
}) {
  const initial = Array.from(name.trim())[0] || '?';
  const index = names.indexOf(initial);
  const color =
    colors[index >= 0 ? index : (initial.codePointAt(0) ?? 0) % colors.length];
  return (
    <WorkspaceStack>
      <Avatar
        aria-hidden="true"
        className={marketingClassNames(
          homeClassNames(
            cn(
              'inline-flex aspect-square flex-none overflow-visible align-middle',
              size === 'portrait'
                ? 'size-[88px]'
                : size === 'editor'
                  ? 'size-[68px]'
                  : size === 'profile'
                    ? 'size-9'
                    : size === 'stack'
                      ? 'size-9'
                      : size === 'group'
                        ? 'size-6'
                        : 'size-7',
            ),
          ),
        )}
      >
        {photo && (
          <AvatarImage
            src={photo}
            alt=""
            className={'rounded-full object-cover'}
          />
        )}
        <AvatarFallback
          style={{ backgroundColor: 'var(--pb-avatar-' + color + ')' }}
          className={marketingClassNames(
            cn(
              'font-semibold text-white',
              size === 'portrait' || size === 'editor' ? 'text-2xl' : 'text-xs',
            ),
          )}
        >
          {initial}
        </AvatarFallback>
        {online && (
          <span
            className={
              'absolute right-0 bottom-0 size-2.5 rounded-full border-2 border-solid border-[var(--pb-surface-rail)] bg-[var(--pb-success)]'
            }
          />
        )}
      </Avatar>
    </WorkspaceStack>
  );
}
