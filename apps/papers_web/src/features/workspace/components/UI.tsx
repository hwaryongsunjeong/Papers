'use client';
import { PageTitle } from '@/components/common/PageTitle';

import { catalogClassNames } from '@/features/catalog/components/catalogStyles';

import { managementClassNames } from '@/components/common/ManagementStyles';

import {
  WorkspaceTabs,
  WorkspaceField,
} from '@/features/workspace/components/WorkspacePrimitives';

import { useSaveFailed } from '@/store/preview-store';
import { useProduct } from '@/providers/ProductProvider';
import {
  Tabs as TabRoot,
  TabsList,
  TabsTrigger,
  TabsContent,
} from '@/components/ui';
import { Surface } from '@/features/workspace/components/styles';
import { ReportAnnouncement } from '@/features/reports/components/ReportAnnouncement';
import { AppFrame } from '@/features/home/components/AppFrame';
import {
  reactions,
  sampleIds,
  sampleSpaces,
} from '@/features/home/__fixtures__/sample';

import type { ReactNode } from 'react';
import { cn } from '@/lib/utils';

function StorageNotice() {
  const failed = useSaveFailed();
  return failed ? (
    <p role="alert">
      변경사항을 저장하지 못했어요. 브라우저 저장 공간을 확인하고 다시 시도해
      주세요.
    </p>
  ) : null;
}
export function Workspace({
  title,
  children,
  space = 'demo',
  className,
}: {
  title: string;
  children: ReactNode;
  space?: string;
  className?: string;
}) {
  const product = useProduct();
  const selected = !product && sampleSpaces[sampleIds.indexOf(space)];
  const reaction = reactions[sampleIds.indexOf(space)];
  return (
    <AppFrame
      spaces={selected ? [selected] : []}
      base={'/spaces/' + encodeURIComponent(space)}
      sample={!!selected}
    >
      <Surface
        data-document-view={title === '문서 열람' ? 'read' : undefined}
        data-view={title}
        className={catalogClassNames(
          managementClassNames(
            cn(
              title === '문서 열람' &&
                '-m-8 max-compact:m-0 min-[1101px]:m-0 min-[1101px]:h-full min-[1101px]:min-h-0 min-[1101px]:flex min-[1101px]:flex-col',
              className,
            ),
          ),
        )}
      >
        {selected &&
          reaction &&
          ['보드', '블록', '템플릿', '구성원', '부서 설정'].includes(title) && (
            <ReportAnnouncement
              space={space}
              name={selected.name}
              score={reaction.score}
              change={reaction.change}
            />
          )}
        <header className="mb-6">
          <PageTitle>{title}</PageTitle>
        </header>
        <StorageNotice />
        {children}
      </Surface>
    </AppFrame>
  );
}
export function Tabs({
  items,
  value,
  onChange,
  label,
  children,
}: {
  items: readonly string[];
  value: string;
  onChange: (v: string) => void;
  label?: (value: string) => ReactNode;
  children?: ReactNode;
}) {
  return (
    <TabRoot value={value} onValueChange={onChange}>
      <WorkspaceTabs>
        <TabsList
          className={catalogClassNames(
            managementClassNames('tabs h-auto flex-wrap justify-start'),
          )}
        >
          {items.map((t) => (
            <TabsTrigger
              {...(!children ? { 'aria-controls': undefined } : {})}
              key={t}
              value={t}
              className={
                'rounded-full px-3 text-xs data-[state=active]:bg-foreground data-[state=active]:text-background data-[state=active]:font-semibold'
              }
            >
              {label?.(t) ?? t}
            </TabsTrigger>
          ))}
        </TabsList>
      </WorkspaceTabs>
      {children && (
        <>
          {items.map((t) => (
            <TabsContent key={t} value={t} forceMount hidden={t !== value}>
              {t === value ? children : null}
            </TabsContent>
          ))}
        </>
      )}
    </TabRoot>
  );
}
export function Field({
  name,
  children,
}: {
  name: string;
  children: ReactNode;
}) {
  return (
    <WorkspaceField>
      <label className={managementClassNames('field')}>
        {name}
        {children}
      </label>
    </WorkspaceField>
  );
}
