'use client';
import { isCourseAnalyticsStale } from '@papers/schemas';
import { useEffect, useState } from 'react';

export function freshnessMessage(refreshedAt: string, now: number) {
  if (!isCourseAnalyticsStale(refreshedAt, now)) return null;
  return `집계가 ${Math.floor((now - Date.parse(refreshedAt)) / 60000)}분 전 기준이에요. 최신이 아닐 수 있어요.`;
}
export function CourseFreshness({ refreshedAt }: { refreshedAt: string }) {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 30000);
    return () => clearInterval(timer);
  }, []);
  const message = freshnessMessage(refreshedAt, now);
  return message ? (
    <p
      role="status"
      className="m-0 mb-3 text-sm leading-relaxed text-balance break-keep text-muted-foreground"
    >
      {message}
    </p>
  ) : null;
}
