import Link from 'next/link';
import { SearchX } from 'lucide-react';

export default function NotFound() {
  return (
    <main className="grid min-h-dvh place-items-center px-5 text-center">
      <div>
        <SearchX size={40} className="mx-auto text-sub" />
        <h1 className="mt-4 mb-0 text-2xl font-extrabold">
          찾는 강좌가 없어요
        </h1>
        <p className="mt-2 mb-0 text-sm text-sub">
          주소가 바뀌었거나 사라진 강좌일 수 있어요.
        </p>
        <Link
          href="/courses"
          className="mt-6 inline-flex rounded-xl bg-brand px-5 py-2.5 text-sm font-bold text-white no-underline"
        >
          강좌 목록으로
        </Link>
      </div>
    </main>
  );
}
