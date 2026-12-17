'use client';
import Link from 'next/link';
import { CloudOff, LoaderCircle } from 'lucide-react';
import { CatalogError } from '@/lib/catalog/api';
export function CatalogFeedback({
  error,
  retry,
}: {
  error?: unknown;
  retry: () => void;
}) {
  const missing = error instanceof CatalogError && error.status === 404;
  return (
    <div
      className="mx-auto my-16 flex max-w-lg flex-col items-center gap-5 rounded-2xl bg-surface p-8 text-center"
      role={error ? 'alert' : 'status'}
    >
      {error ? (
        <CloudOff size={32} className="text-sub" aria-hidden />
      ) : (
        <LoaderCircle
          size={28}
          className="motion-safe:animate-spin text-brand"
          aria-hidden
        />
      )}
      <h1 className="m-0 text-xl font-bold">
        {missing
          ? '강좌를 찾을 수 없어요'
          : error
            ? '강좌 정보를 불러올 수 없어요'
            : '강좌 정보를 불러오고 있어요'}
      </h1>
      {Boolean(error) && (
        <p className="m-0 text-sm text-sub">
          {missing
            ? '주소를 확인하거나 다른 강좌를 선택해 주세요.'
            : '연결 상태를 확인한 뒤 다시 시도해 주세요.'}
        </p>
      )}
      {Boolean(error) && !missing && (
        <button
          type="button"
          onClick={retry}
          className="min-h-11 rounded-xl bg-brand px-6 font-semibold text-white hover:bg-brand-strong"
        >
          다시 연결
        </button>
      )}
      {missing && (
        <Link
          href="/courses"
          className="rounded-xl bg-brand px-6 py-3 font-semibold text-white no-underline"
        >
          강좌 목록으로
        </Link>
      )}
    </div>
  );
}
