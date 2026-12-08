'use client';
import { assistantClassNames } from "@/features/assistant/components/assistantStyles";

import { homeClassNames } from "@/features/home/components/homeStyles";

import Link from 'next/link';
import { Button } from '@/components/ui';
import { Workspace } from './UI';
export function ServicePending({
  title,
  space,
  children,
}: {
  title: string;
  space: string;
  children: React.ReactNode;
}) {
  return (
    <Workspace title={title} space={space}>
      <section className={assistantClassNames("mx-auto flex min-h-[50vh] max-w-xl flex-col items-center justify-center gap-5 text-center")}>
        <span className={assistantClassNames(homeClassNames("omokAvatar"))} aria-hidden />
        <h2 className={assistantClassNames("text-xl font-semibold")}>
          {title} 연결을 준비하고 있어요
        </h2>
        <p className={assistantClassNames("text-sm leading-7 text-muted-foreground")}>{children}</p>
        <div className={assistantClassNames("flex gap-3")}>
          <Button variant="outline" asChild>
            <Link href="/search">문서 검색</Link>
          </Button>
          <Button asChild>
            <Link href={`/spaces/${space}/templates`}>템플릿 둘러보기</Link>
          </Button>
        </div>
      </section>
    </Workspace>
  );
}
