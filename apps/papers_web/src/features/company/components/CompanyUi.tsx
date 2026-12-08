import type { ComponentProps, ReactNode } from 'react';
import { cva } from 'class-variance-authority';
import { cn } from '@/lib/utils';

// 회사 관리·회사 만들기·관리자 초대 수락이 같이 쓰는 조각 (company-management.css에서 옮김)

/** 버튼 전환 효과. tokens.css(레이어 없음)의 전역 버튼 전환보다 앞서야 해서 important로 둔다. */
export const buttonTransition =
  '[&_button]:[transition:background-color_0.18s,color_0.18s,border-color_0.18s]!';

export const roundIcon = cva(
  'inline-flex items-center justify-center bg-[#f5e8ed] text-primary',
  {
    variants: {
      size: {
        md: 'size-[46px] min-w-[46px] rounded-[14px]',
        sm: 'size-9 min-w-9 rounded-[11px]',
      },
    },
    defaultVariants: { size: 'md' },
  },
);

export function Pill({
  error = false,
  children,
}: {
  error?: boolean;
  children: ReactNode;
}) {
  return (
    <span
      className={cn(
        'inline-flex rounded-[7px] px-2 py-[5px] text-[11px] whitespace-nowrap',
        error ? 'bg-[#fff0ee] text-[#b33428]' : 'bg-[#f2f1f5] text-[#666471]',
      )}
    >
      {children}
    </span>
  );
}

/** 오류 문단. 안의 링크·버튼은 글자색을 따르고 밑줄을 친다. */
export function CompanyError({ className, ...props }: ComponentProps<'p'>) {
  return (
    <p
      role="alert"
      className={cn(
        'my-3 rounded-[10px] bg-[#fff2f2] px-3.5 py-3 text-[13px] leading-[1.6] text-[#ab3038] [overflow-wrap:anywhere] [&_a]:text-inherit [&_a]:underline [&_button]:text-inherit [&_button]:underline',
        className,
      )}
      {...props}
    />
  );
}

/** 빈 상태·안내 묶음. 제목(h2·h3)과 설명(p)을 안에 둔다. */
export function CompanyEmpty({ className, ...props }: ComponentProps<'div'>) {
  return (
    <div
      className={cn(
        'grid justify-items-center gap-3.5 px-6 py-[52px] text-center leading-[1.6] [&_h2]:text-[length:var(--pb-font-17)] [&_h2]:font-[650] [&_h3]:text-[length:var(--pb-font-17)] [&_h3]:font-[650] [&_p]:max-w-[360px] [&_p]:text-[length:var(--pb-font-13)] [&_p]:text-[#777581]',
        className,
      )}
      {...props}
    />
  );
}

/** 회사 관리 대화상자. shadcn DialogContent의 폭·여백을 덮어쓴다. */
export const companyDialog = cn(
  'max-h-[90dvh] w-[calc(100%-32px)] max-w-[520px] overflow-y-auto rounded-[20px] p-[26px] sm:max-w-[520px] max-narrow:p-[22px]',
  buttonTransition,
);

export const companySelect =
  'max-w-full rounded-[9px] border border-[#e3e2e8] bg-background px-2.5 py-2 text-[13px] text-inherit';
