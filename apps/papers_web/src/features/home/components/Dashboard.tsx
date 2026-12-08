'use client';
import { EmployeeHome } from './EmployeeHome';
import { usePreviewIdentity } from '@/features/department/hooks/usePreviewIdentity';
import { homeClassNames } from '@/features/home/components/homeStyles';

import { AdministratorSetupNotice } from '@/features/auth/components/AdministratorSetup';

import { AppFrame } from '@/features/home/components/AppFrame';

import { SpaceFolders } from '@/features/home/components/SpaceFolders';
import { MonthCalendar } from '@/features/home/components/MonthCalendar';
import { OmokSpaceDialog } from '@/features/assistant/components/OmokSpaceDialog';
import { InvitationInbox } from '@/features/company/components/InvitationInbox';
import { useDashboard } from '../hooks/useDashboard';
import { RecentDocuments } from './RecentDocuments';
import { HomeShortcuts } from './HomeShortcuts';
export type { HomeState } from '../hooks/useDashboard';
export function Dashboard(props: Parameters<typeof useDashboard>[0]) {
  const model = useDashboard(props);
  const { identity } = usePreviewIdentity();
  const { sample, product, spaces, profile, picker, setPicker, base } = model;
  if (!product && identity.role !== 'CEO') return <EmployeeHome />;
  return (
    <AppFrame spaces={spaces} base={base} sample={sample} home>
      <div className={homeClassNames('homeV3')}>
        <h1>
          어서오세요, {product?.account.user?.name || profile.name || '이승열'}
          님
        </h1>
        {product?.account.user && (
          <InvitationInbox
            key={product.account.user.id}
            userId={product.account.user.id}
            csrf={product.account.csrfToken}
          />
        )}
        {product && <AdministratorSetupNotice account={product.account} />}
        <SpaceFolders spaces={spaces} sample={sample} />
        <div className={homeClassNames('homeV3Columns')}>
          <RecentDocuments {...model} />
          <MonthCalendar sample={sample} />
        </div>
        <HomeShortcuts {...model} />
      </div>
      <OmokSpaceDialog
        open={picker}
        close={() => setPicker(false)}
        spaces={spaces}
      />
    </AppFrame>
  );
}
