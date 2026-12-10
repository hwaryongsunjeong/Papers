import Image from 'next/image';
import { spaceTextColor } from '@/features/spaces/utils/spaceAppearance';
export function SpaceAvatar({
  name,
  color,
  small = false,
  abbreviation,
  avatar,
}: {
  name: string;
  color: string;
  small?: boolean;
  abbreviation?: string;
  avatar?: string;
}) {
  return (
    <span
      data-space-avatar
      className="[[data-app-side]_.workspace_>_&]:w-9 [[data-app-side]_.workspace_>_&]:h-9 [[data-app-side]_.workspace_>_&]:rounded-[12px] [[data-app-side]_.workspace_>_&]:text-xs [display:inline-grid] place-items-center [flex:none] text-white w-[var(--pb-size-44)] h-[var(--pb-size-44)] rounded-[14px] font-bold text-sm [.shellMenu.spaceMenu_&]:w-8! [.shellMenu.spaceMenu_&]:h-8! [.shellMenu.spaceMenu_&]:[flex:none] [.shellMenu.spaceMenu_&]:text-white [.shellMenu.spaceMenu_&]:[background:#55515f]"
      aria-hidden
      style={{
        background: color,
        color: spaceTextColor(color),
        ...(small
          ? {
              width: 26,
              height: 26,
              borderRadius: 8,
              fontSize: 'var(--text-xs)',
            }
          : {}),
      }}
    >
      {avatar ? (
        <Image
          unoptimized
          width={320}
          height={320}
          src={avatar}
          alt=""
          className="size-full rounded-[inherit] object-cover"
        />
      ) : (
        abbreviation?.trim() || Array.from(name).slice(0, 2).join('')
      )}
    </span>
  );
}
