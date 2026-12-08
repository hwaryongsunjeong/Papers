'use client';

import type { ConnectedState } from '@/features/workspace/hooks/useConnectedWorkspace';
import type { DocumentSession } from '../utils/documentSession';
import { useServerDocumentEditor } from '../hooks/useServerDocumentEditor';
import { ServerDocumentRead } from './ServerDocumentRead';
import { ServerDocumentWrite } from './ServerDocumentWrite';

export function ServerDocumentEditor({
  state,
  onBack,
}: {
  state: ConnectedState;
  onBack: () => void;
}) {
  if (!state.space || !state.doc || !state.account?.user) return null;
  return (
    <DocumentEditorSession
      state={{
        ...state,
        space: state.space,
        doc: state.doc,
        account: { ...state.account, user: state.account.user },
      }}
      onBack={onBack}
    />
  );
}
function DocumentEditorSession({
  state,
  onBack,
}: {
  state: DocumentSession;
  onBack: () => void;
}) {
  const model = useServerDocumentEditor(state, onBack);
  return model.canEdit ? (
    <ServerDocumentWrite {...model} />
  ) : (
    <ServerDocumentRead {...model} />
  );
}
