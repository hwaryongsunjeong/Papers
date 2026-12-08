import { catalogClassNames } from '@/features/catalog/components/catalogStyles';

import { managementClassNames } from '@/components/common/ManagementStyles';

import { WorkspaceTabs } from '@/features/workspace/components/WorkspacePrimitives';
import type { ReactNode } from 'react';
import { Tabs, TabsList, TabsTrigger, TabsContent } from '@/components/ui';

/** Manual activation keeps dialog focus restoration from changing a dirty tab. */
export function AccountTabs({
  items,
  value,
  onChange,
  children,
}: {
  items: readonly string[];
  value: string;
  onChange: (value: string) => void;
  children: ReactNode;
}) {
  return (
    <Tabs value={value} onValueChange={onChange} activationMode="manual">
      <WorkspaceTabs>
        <TabsList className={catalogClassNames(managementClassNames('tabs'))}>
          {items.map((tab) => (
            <TabsTrigger key={tab} value={tab}>
              {tab}
            </TabsTrigger>
          ))}
        </TabsList>
      </WorkspaceTabs>
      {items.map((tab) => (
        <TabsContent key={tab} value={tab} forceMount hidden={tab !== value}>
          {tab === value ? children : null}
        </TabsContent>
      ))}
    </Tabs>
  );
}
