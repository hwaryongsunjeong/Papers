'use client';
import { useEffect } from 'react';
import { useStored } from '@/features/workspace/model/useStored';
import { accessNoticeKey, setAccessNotice } from '../model/accessNotice';

/** 셸 하단 토스트. 가드가 남긴 문구를 2.5초 보여 주고 지운다. */
export function AccessToast() {
  const [message] = useStored<string>(accessNoticeKey, '');
  useEffect(() => {
    if (!message) return;
    const timer = window.setTimeout(() => setAccessNotice(''), 2500);
    return () => window.clearTimeout(timer);
  }, [message]);
  return message ? (
    <p className="shellToast" role="status">
      {message}
    </p>
  ) : null;
}
