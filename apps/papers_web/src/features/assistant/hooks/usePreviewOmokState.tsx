'use client';

import { useEffect, useRef, useState } from 'react';

import { useRouter } from 'next/navigation';

import { save } from '@/features/workspace/__fixtures__/fixtures';
import { createDocument } from '@/features/documents/__fixtures__/createDocument';

import {
  documentContent,
  legacyBlocks,
} from '@/features/editor/utils/editorContent';
import {
  exampleRequest,
  mapOmokDraft,
  omokTemplates,
  type OmokTemplate,
} from '@/features/assistant/utils/omokDrafts';

import { Turn } from '@/features/assistant/utils/OmokSupport';
export function usePreviewOmokState({
  base,
  space,
  loading = false,
}: {
  base: string;
  space: string;
  loading?: boolean;
}) {
  const [text, setText] = useState('');
  const [turns, setTurns] = useState<Turn[]>([
    { text: exampleRequest, result: loading ? 'pending' : 'done' },
  ]);
  const [step, setStep] = useState(loading ? 1 : 3);
  const [choice, setChoice] = useState<OmokTemplate>('weekly-report');
  const [saveError, setSaveError] = useState('');
  const [saved, setSaved] = useState(false);
  const draftId = useRef<string | null>(null);
  const input = useRef<HTMLTextAreaElement>(null);
  const router = useRouter();
  const last = turns.at(-1)!;
  const busy = last.result === 'pending';
  const draft = mapOmokDraft(choice, last.text);
  const selected = omokTemplates.find((item) => item.id === choice)!;
  useEffect(() => {
    if (!busy) return;
    const timers = [
      window.setTimeout(() => setStep(1), 500),
      window.setTimeout(() => setStep(2), 1200),
      window.setTimeout(() => {
        const result = !navigator.onLine
          ? 'error'
          : last.text.trim().length < 12
            ? 'short'
            : 'done';
        setTurns((current) =>
          current.map((turn, index) =>
            index === current.length - 1 ? { ...turn, result } : turn,
          ),
        );
        setStep(3);
        setChoice('weekly-report');
      }, 2100),
    ];
    return () => timers.forEach(window.clearTimeout);
  }, [busy, last.text]);
  function send(value: string) {
    if (!value.trim() || busy) return;
    setTurns((current) => [
      ...current,
      { text: value.trim(), result: 'pending' },
    ]);
    setText('');
    setStep(0);
    setSaved(false);
    setSaveError('');
    draftId.current = null;
  }
  function persist() {
    if (last.result !== 'done') return null;
    const id = draftId.current ?? crypto.randomUUID();
    if (
      !save(space + '/docs/' + id, {
        ...createDocument(space, id),
        title: draft.title,
        ...documentContent(legacyBlocks(draft.body)),
        templateId: choice,
      })
    ) {
      setSaveError(
        '초안을 저장하지 못했어요. 입력한 내용은 유지돼요. 다시 시도해 주세요.',
      );
      return null;
    }
    draftId.current = id;
    setSaveError('');
    setSaved(true);
    return id;
  }
  function startDocument() {
    const id = persist();
    if (id) router.push(base + '/docs/' + id + '/edit');
  }

  return {
    base,
    space,
    loading,
    text,
    setText,
    turns,
    setTurns,
    step,
    setStep,
    choice,
    setChoice,
    saveError,
    setSaveError,
    saved,
    setSaved,
    draftId,
    input,
    router,
    last,
    busy,
    draft,
    selected,
    send,
    persist,
    startDocument,
  };
}
export type PreviewOmokState = ReturnType<typeof usePreviewOmokState>;
