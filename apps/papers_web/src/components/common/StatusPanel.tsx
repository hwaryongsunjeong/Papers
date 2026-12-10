import Link from 'next/link';
import type { ReactNode } from 'react';
import { ArrowLeft, LockKeyhole, Sparkles } from 'lucide-react';
export function StatusPanel({
  title,
  description,
  restricted = false,
  children,
}: {
  title: string;
  description: string;
  restricted?: boolean;
  children?: ReactNode;
}) {
  return (
    <section
      data-workspace
      className="my-auto flex w-full max-w-xl self-center flex-col items-center gap-5 px-5 py-10 text-center"
    >
      <div className="relative grid size-32 place-items-center rounded-full bg-muted">
        <span
          aria-hidden
          className="size-24 rounded-full [background:#faf3e9_url('/images/login.webp')_44%_47%_/_340%_auto]"
        />
        <span className="absolute bottom-0 right-0 grid size-10 place-items-center rounded-xl bg-foreground text-background">
          {restricted ? <LockKeyhole size={18} /> : <Sparkles size={18} />}
        </span>
      </div>
      <div className="space-y-3">
        <h1 className="m-0 text-2xl font-bold tracking-tight">{title}</h1>
        <p className="text-sm leading-relaxed text-muted-foreground">
          {description}
        </p>
      </div>
      {children}
      <Link
        href="/"
        className="inline-flex items-center gap-2 rounded-lg bg-muted px-5 py-3 text-sm font-medium text-foreground"
      >
        <ArrowLeft size={15} />내 업무 공간으로
      </Link>
    </section>
  );
}
