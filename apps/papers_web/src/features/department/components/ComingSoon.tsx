import type { ReactNode } from 'react';

/**
 * 메뉴가 가리키는 v7 화면 중 아직 만들지 않은 곳의 자리표시.
 * 해당 화면을 구현하는 작업에서 이 컴포넌트 사용을 걷어낸다.
 */
export function ComingSoon({
  title,
  children,
}: {
  title: string;
  children?: ReactNode;
}) {
  return (
    <section
      aria-labelledby="coming-soon-title"
      className="mx-auto grid max-w-xl justify-items-center gap-2 px-4 py-24 text-center"
    >
      <h1 id="coming-soon-title" className="text-2xl font-semibold">
        {title}
      </h1>
      <p className="text-sm text-muted-foreground">화면 준비 중이에요.</p>
      {children}
    </section>
  );
}
