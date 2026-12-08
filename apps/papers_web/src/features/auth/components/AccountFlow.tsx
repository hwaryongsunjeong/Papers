'use client';

import { useAccountFlowState } from '../hooks/useAccountFlowState';
import { AccountFlowForm } from './AccountFlowForm';
export function AccountFlow(props: Parameters<typeof useAccountFlowState>[0]) {
 const model = useAccountFlowState(props);
 const {  } = model;
 return (
    <AccountFlowForm {...model} />
  );
}

