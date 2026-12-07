import type { ReactNode } from 'react';
import { Tabs, TabsList, TabsTrigger, TabsContent } from '@/components/ui/tabs';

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
      <TabsList className="tabs">
        {items.map((tab) => (
          <TabsTrigger key={tab} value={tab}>
            {tab}
          </TabsTrigger>
        ))}
      </TabsList>
      {items.map((tab) => (
        <TabsContent key={tab} value={tab} forceMount hidden={tab !== value}>
          {tab === value ? children : null}
        </TabsContent>
      ))}
    </Tabs>
  );
}
