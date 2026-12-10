'use client';
import { useState } from 'react';
import { Tabs, TabsList, TabsTrigger } from '@/components/ui';
import { HomeDocumentList } from './EmployeeHomeParts';
import { HomeTeamActivity } from './HomeTeamActivity';
import type { DepartmentDocument } from '@/features/department/schemas/board';
export function HomeTeamDesk({
  documents,
  stars,
  setStars,
}: {
  documents: DepartmentDocument[];
  stars: string[];
  setStars: (next: (current: string[]) => string[]) => boolean;
}) {
  const [tab, setTab] = useState('최근 문서');
  return (
    <section className="flex min-h-56 min-w-0 flex-col">
      <header className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <h2 className="m-0 text-base font-semibold">팀 업무 데스크</h2>
        <Tabs value={tab} onValueChange={setTab}>
          <TabsList className="h-auto gap-0.5 bg-muted/70 p-1">
            {['최근 문서', '확정 문서', '최근 활동'].map((t) => (
              <TabsTrigger key={t} value={t} className="px-2 text-xs">
                {t}
              </TabsTrigger>
            ))}
          </TabsList>
        </Tabs>
      </header>
      <div className="min-h-56 flex-1 rounded-xl bg-[#f2f5f4] px-4 py-1">
        {tab === '최근 활동' ? (
          <HomeTeamActivity documents={documents} />
        ) : (
          <HomeDocumentList
            items={
              tab === '확정 문서'
                ? documents.filter((d) => d.status === '확정')
                : documents
            }
            stars={stars}
            setStars={setStars}
            empty="팀의 문서가 등록되면 이곳에 표시돼요."
          />
        )}
      </div>
    </section>
  );
}
