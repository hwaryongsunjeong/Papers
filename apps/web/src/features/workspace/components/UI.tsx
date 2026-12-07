'use client';
import { useProduct } from '@/features/workspace/model/ProductProvider';
import {
  Tabs as TabRoot,
  TabsList,
  TabsTrigger,
  TabsContent,
} from '@/components/ui/tabs';
import { Surface } from '@/features/workspace/components/styles';
import { ReportAnnouncement } from '@/features/reports/components/ReportAnnouncement';
import { AppFrame } from '@/features/home/components/AppFrame';
import {
  reactions,
  sampleIds,
  sampleSpaces,
} from '@/features/home/model/sample';

import { useState, useEffect, type ReactNode } from 'react';

function StorageNotice() {
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    const fail = () => setFailed(true),
      reset = () => setFailed(false);
    window.addEventListener('pb-save-error', fail);
    window.addEventListener('pb-storage', reset);
    return () => {
      window.removeEventListener('pb-save-error', fail);
      window.removeEventListener('pb-storage', reset);
    };
  }, []);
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
}: {
  title: string;
  children: ReactNode;
  space?: string;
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
      <Surface data-view={title}>
        {selected &&
          reaction &&
          ['보드', '블록', '템플릿', '구성원', '스페이스 설정'].includes(
            title,
          ) && (
            <ReportAnnouncement
              space={space}
              name={selected.name}
              score={reaction.score}
              change={reaction.change}
            />
          )}
        <h1>{title}</h1>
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
      <TabsList className="tabs h-auto flex-wrap justify-start">
        {items.map((t) => (
          <TabsTrigger
            {...(!children ? { 'aria-controls': undefined } : {})}
            key={t}
            value={t}
            className="rounded-full px-4 text-sm data-[state=active]:bg-foreground data-[state=active]:text-background data-[state=active]:font-semibold"
          >
            {label?.(t) ?? t}
          </TabsTrigger>
        ))}
      </TabsList>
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
    <label className="field">
      {name}
      {children}
    </label>
  );
}
