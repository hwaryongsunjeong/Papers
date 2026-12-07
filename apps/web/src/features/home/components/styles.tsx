import type { ComponentProps } from 'react';
import { cn } from '@/lib/utils';

export function Shell({ className, ...props }: ComponentProps<'div'>) {
  return <div {...props} className={cn('pb-home-styles-shell', className)} />;
}
export function Side({ className, ...props }: ComponentProps<'aside'>) {
  return <aside {...props} className={cn('pb-home-styles-side', className)} />;
}
export function Main({ className, ...props }: ComponentProps<'main'>) {
  return <main {...props} className={cn('pb-home-styles-main', className)} />;
}
export function Rail({ className, ...props }: ComponentProps<'aside'>) {
  return <aside {...props} className={cn('pb-home-styles-rail', className)} />;
}
export function Spaces({ className, ...props }: ComponentProps<'div'>) {
  return <div {...props} className={cn('pb-home-styles-spaces', className)} />;
}
export function Card({ className, ...props }: ComponentProps<'button'>) {
  return <button {...props} className={cn('pb-home-styles-card', className)} />;
}
export function Badge({ className, ...props }: ComponentProps<'span'>) {
  return <span {...props} className={cn('pb-home-styles-badge', className)} />;
}
export function Columns({ className, ...props }: ComponentProps<'div'>) {
  return <div {...props} className={cn('pb-home-styles-columns', className)} />;
}
export function Box({ className, ...props }: ComponentProps<'section'>) {
  return <section {...props} className={cn('pb-home-styles-box', className)} />;
}
