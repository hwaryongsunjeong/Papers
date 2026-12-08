import type { ComponentProps, MouseEventHandler } from 'react';
import Image from 'next/image';
import Link from 'next/link';
import { ArrowUpRight } from 'lucide-react';
import { logoMark } from '@/components/common/papersLogo';
import { cn } from '@/lib/utils';

export function Layout({ className, ...props }: ComponentProps<'main'>) {
  return (
    <main
      {...props}
      className={cn(
        'grid min-h-dvh grid-cols-1 bg-background p-3 text-foreground [--art-width:0%] md:grid-cols-2 md:p-4 md:[--art-width:50%]',
        className,
      )}
    />
  );
}

export function Panel({
  className,
  children,
  imageSrc = '/images/login.webp',
  onHomeClick,
  ...props
}: ComponentProps<'aside'> & {
  imageSrc?: string;
  onHomeClick?: MouseEventHandler<HTMLAnchorElement>;
}) {
  return (
    <aside
      {...props}
      className={cn(
        'relative isolate flex min-h-64 flex-col justify-between overflow-hidden rounded-xl bg-[var(--pb-illustration-paper)] text-foreground md:sticky md:top-4 md:h-[calc(100dvh-32px)] md:min-h-[540px]',
        className,
      )}
    >
      <Image
        src={imageSrc}
        alt=""
        fill
        preload
        sizes="(min-width: 768px) 50vw, 100vw"
        className="-z-20 object-cover object-[center_45%]"
      />
      <div
        aria-hidden
        className="absolute inset-0 -z-10 bg-[linear-gradient(180deg,rgba(255,245,235,0.75)_0%,transparent_28%,transparent_52%,rgba(255,245,235,0.96)_100%)]"
      />
      <div className="flex items-center justify-between gap-4 p-5 lg:p-8">
        <Link
          href="/"
          onClick={onHomeClick}
          className="authBrand rounded-sm text-foreground no-underline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-primary [&_strong]:flex [&_strong]:items-center [&_strong]:gap-2.5 [&_strong]:text-2xl"
          aria-label="Papers 홈"
        >
          <Brand />
        </Link>
        <Link
          href="/"
          onClick={onHomeClick}
          className="inline-flex min-h-9 items-center gap-2 rounded-full bg-white/60 px-4 text-xs text-secondary-foreground backdrop-blur-sm transition-colors hover:bg-white/90 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-primary"
        >
          홈으로 <ArrowUpRight size={14} aria-hidden />
        </Link>
      </div>
      <div className="px-6 pt-24 pb-7 text-center md:px-10 md:pt-16 md:pb-12 lg:pb-16 [&_h2]:m-0 [&_h2]:text-2xl [&_h2]:font-medium [&_h2]:leading-snug [&_h2]:tracking-tight md:[&_h2]:text-4xl lg:[&_h2]:text-[36px] [&_p]:mx-auto [&_p]:mt-4 [&_p]:mb-0 [&_p]:max-w-80 [&_p]:text-sm [&_p]:leading-relaxed [&_p]:text-secondary-foreground max-md:[&_p]:hidden">
        {children}
      </div>
    </aside>
  );
}

export function Right({ className, ...props }: ComponentProps<'section'>) {
  return (
    <section
      {...props}
      className={cn(
        'authContent flex min-w-0 flex-col justify-center px-5 py-10 text-sm leading-relaxed md:px-10 md:py-12 xl:px-20',
        '[&>*]:mx-auto [&>*]:w-full [&>*]:max-w-[420px]',
        '[&_[data-slot=input]]:h-12 [&_[data-slot=input]]:rounded-lg [&_[data-slot=input]]:border-transparent [&_[data-slot=input]]:bg-muted [&_[data-slot=input]]:shadow-none [&_[data-slot=input]:focus-visible]:border-primary [&_[data-slot=input]:focus-visible]:ring-2 [&_[data-slot=input]:focus-visible]:ring-primary/15 [&_[data-slot=input][aria-invalid=true]]:border-destructive',
        '[&_[data-slot=button]]:min-h-12 [&_[data-slot=button]]:rounded-lg [&_[data-slot=button]]:text-sm [&_[data-slot=button]]:shadow-none [&_[data-slot=button][type=submit]]:w-full',
        '[&_input[type=checkbox]]:size-4 [&_input[type=checkbox]]:accent-primary [&_a:focus-visible]:outline-2 [&_a:focus-visible]:outline-offset-4 [&_a:focus-visible]:outline-primary',
        className,
      )}
    />
  );
}

export function Brand() {
  return (
    <strong className="font-[family-name:var(--pb-font-serif)]">
      <Image {...logoMark} alt="" className="h-7 w-auto" />
      Papers
    </strong>
  );
}
