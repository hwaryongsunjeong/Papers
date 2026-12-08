'use client';

import { useEffect, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import { useProduct } from '@/providers/ProductProvider';
import { useConnectedWorkspace } from '@/features/workspace/hooks/useConnectedWorkspace';

export function useServerDocumentPage({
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
      const doc = await current.createDocumentMutation({
        spaceId: space,
        input: {
          title: '',
          ...(template ? { templateId: template.id } : {}),
          ...(block ? { content: block.content } : {}),
        },
      });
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
  return { space, id, state, createRequested, setCreateRequested, back };
}
