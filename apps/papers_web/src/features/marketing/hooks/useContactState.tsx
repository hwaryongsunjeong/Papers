'use client';
import { useEffect, useRef, useState } from 'react';

export function useContactState({
  initialKind = '사용 방법',
}: {
  initialKind?: string;
}) {
  const [kind, setKind] = useState(initialKind);
  const [state, setState] = useState<'editing' | 'sending' | 'done'>('editing');
  const [file, setFile] = useState<File | null>(null);
  const [fileError, setFileError] = useState('');
  const [drag, setDrag] = useState(false);
  const [guide, setGuide] = useState(false);
  const input = useRef<HTMLInputElement>(null);
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  useEffect(
    () => () => {
      if (timerRef.current) clearTimeout(timerRef.current);
    },
    [],
  );
  function chooseFile(next?: File) {
    setDrag(false);
    if (!next) return;
    const error = !['image/png', 'image/jpeg'].includes(next.type)
      ? 'PNG 또는 JPG 이미지를 선택해 주세요.'
      : next.size > 10 * 1024 * 1024
        ? '10MB 이하 이미지를 선택해 주세요.'
        : '';
    setFileError(error);
    if (!error) setFile(next);
  }

  return {
    initialKind,
    kind,
    setKind,
    state,
    setState,
    file,
    setFile,
    fileError,
    setFileError,
    drag,
    setDrag,
    guide,
    setGuide,
    input,
    timerRef,
    chooseFile,
  };
}
export type ContactState = ReturnType<typeof useContactState>;
