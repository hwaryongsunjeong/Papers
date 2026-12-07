'use client';
import { useEffect, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import { useProduct } from '@/features/workspace/model/ProductProvider';
import { useConnectedWorkspace } from '@/features/workspace/model/useConnectedWorkspace';
import { Workspace } from '@/features/workspace/components/UI';
import { ChevronLeft } from 'lucide-react';
import { ServerDocumentEditor } from './ServerDocumentEditor';
import { api, type ServerDocument } from '@/lib/api/client';
import { Button } from '@/components/ui/button';
export function ServerDocumentPage({
  space,
  id,
  params,
}: {
  space: string;
  id: string;
  params: Record<string, string>;
}) {
  const product = useProduct()!;
  const state = useConnectedWorkspace(space, id);
  const started = useRef(false);
  const [createRequested, setCreateRequested] = useState(false);
  const router = useRouter();
  const actions = useRef(state);
  useEffect(() => {
    actions.current = state;
  });
  useEffect(() => {
    if (!state.account?.user || !state.space || started.current) return;
    if (id === 'new' && !createRequested) return;
    started.current = true;
    const current = actions.current;
    if (id !== 'new') {
      if (current.doc?.id === id && current.restored) return;
      let loaded = false;
      void current
        .run(async () => {
          await current.loadSpace(current.space!);
          loaded = true;
          // openDocument handles its own run lock, so call it after load completes.
        })
        .then(() => {
          if (loaded) return current.openDocument(id);
        });
      return;
    }
    void current.run(async () => {
      const template = params.template
        ? product.templates.find((item) => item.id === params.template)
        : undefined;
      const block = params.block
        ? product.blocks.find((item) => item.id === params.block)
        : undefined;
      if ((params.template && !template) || (params.block && !block)) {
        // No POST was sent: allow a retry after the catalog reconnects.
        // Once a POST starts, keep the guard because its outcome may be unknown.
        started.current = false;
        setCreateRequested(false);
        throw new Error(
          '사용할 수 없는 양식이에요. 목록에서 다시 선택해 주세요.',
        );
      }
      const doc = await api<ServerDocument>(
        'document',
        `/spaces/${space}/documents`,
        {
          method: 'POST',
          csrf: current.csrf,
          body: {
            title: '',
            ...(template ? { templateId: template.id } : {}),
            ...(block ? { content: block.content } : {}),
          },
        },
      );
      current.setDoc(doc);
      await product.refresh();
      router.replace(`/spaces/${space}/docs/${doc.id}/edit`);
    });
  }, [
    id,
    space,
    state.account?.user,
    state.space,
    product,
    params,
    router,
    createRequested,
  ]);
  const back = () => router.push(`/spaces/${space}/board`);
  return (
    <Workspace
      title={state.doc && !state.canEdit ? '문서 열람' : '문서 작성'}
      space={space}
    >
      {state.error && (
        <p className="writeSaveError" role="alert">
          {state.error}
        </p>
      )}
      {state.restored && (
        <p className="serverRestored" role="status">
          미저장 문서 초안을 복원했어요.
        </p>
      )}
      {state.doc ? (
        <ServerDocumentEditor key={state.doc.id} state={state} onBack={back} />
      ) : (
        <>
          <div className="actions editorActions">
            <button
              type="button"
              className="writeBack"
              aria-label="보드로 돌아가기"
              onClick={back}
            >
              <ChevronLeft size={18} />
            </button>
            <div className="writeBreadcrumb">
              <span>보드</span>
              <span>/</span>
              <strong>{id === 'new' ? '새 보고서' : '문서'}</strong>
            </div>
            <div className="writeHeaderActions" />
          </div>
          <div className="serverStart">
            <article className="paper">
              <h2>
                {id === 'new' ? '새 보고서를 시작할까요?' : '문서를 여는 중'}
              </h2>
              <p role="status">
                {state.busy
                  ? '문서를 불러오고 있어요.'
                  : id === 'new'
                    ? '선택한 양식으로 새 초안을 만들까요? 페이지를 여는 것만으로 문서가 저장되지는 않아요.'
                    : '문서를 선택해 주세요.'}
              </p>
              {id === 'new' && createRequested && state.error && (
                <p>
                  생성 결과를 확인하지 못했어요. 중복 생성을 피하려면 보드에서
                  문서를 먼저 확인해 주세요.
                </p>
              )}
              <div className="actions">
                <Button variant="outline" onClick={back}>
                  보드로 돌아가기
                </Button>
                {id === 'new' && (
                  <Button
                    disabled={createRequested || state.busy}
                    onClick={() => setCreateRequested(true)}
                  >
                    초안 만들기
                  </Button>
                )}
              </div>
            </article>
          </div>
        </>
      )}
      {state.notice && (
        <p className="writeToast" role="status">
          {state.notice}
        </p>
      )}
    </Workspace>
  );
}
