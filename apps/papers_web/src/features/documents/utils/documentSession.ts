import type { ConnectedState } from '@/features/workspace/model/useConnectedWorkspace';
export type DocumentSession = ConnectedState & { doc: NonNullable<ConnectedState['doc']>; space: NonNullable<ConnectedState['space']>; account: NonNullable<ConnectedState['account']> & { user: NonNullable<NonNullable<ConnectedState['account']>['user']> } };
