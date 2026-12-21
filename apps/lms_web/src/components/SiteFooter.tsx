import { Brand } from './Brand';

export function SiteFooter() {
  return (
    <footer className="mt-20 border-t border-line bg-surface">
      <div className="mx-auto flex max-w-[1200px] flex-col gap-4 px-5 py-10 text-xs text-sub sm:flex-row sm:items-start sm:justify-between">
        <div className="space-y-3">
          <Brand />
          <p className="m-0">© 2026 EduPapers</p>
        </div>
        <div className="space-y-1 sm:text-right">
          <p className="m-0">학습자 프로필은 시연용 가상 데이터예요.</p>
          <p className="m-0">평점과 진도 통계에는 시연 기록이 포함됩니다.</p>
        </div>
      </div>
    </footer>
  );
}
