import type { ReactNode } from 'react';
export function LabPanel({ children }: { children: ReactNode }) {
  return (
    <section className="rounded-xl border border-border/60 bg-white p-5">
      {children}
    </section>
  );
}
