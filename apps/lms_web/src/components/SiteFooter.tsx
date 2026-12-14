import { Brand } from './Brand';

export function SiteFooter() {
  return (
    <footer className="mt-20 border-t border-line bg-surface">
      <div className="mx-auto flex max-w-[1200px] flex-col gap-4 px-5 py-10 text-xs text-sub sm:flex-row sm:items-start sm:justify-between">
        <div className="space-y-3">
          <Brand />
          <p className="m-0">배움이 쌓이는 곳, 에듀페이퍼스</p>
        </div>
        <div className="space-y-1 sm:text-right">
          <p className="m-0">모든 강좌·수강평·수치는 시연용 가상 데이터예요.</p>
          <p className="m-0">© 2026 EduPapers. Papers 데모 LMS</p>
        </div>
      </div>
    </footer>
  );
}
