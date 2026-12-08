import { Check, FileText, LockKeyhole } from 'lucide-react';
import { Badge, Input } from '@/components/ui';
import { cn } from '@/lib/utils';
import { departmentName } from '../utils/identity';
import { kindLabels, type DepartmentDocument } from '../schemas/board';
const statusTone = {
  작성: 'border-[#ded9ef] bg-[#f2effa] text-[#6b5f9d]',
  검토: 'border-[#ebdfbc] bg-[#faf5e6] text-[#92702a]',
  확정: 'border-[#cce1d7] bg-[#edf6f0] text-[#3b7660]',
  반려: 'border-[#edcfc2] bg-[#fcf0e9] text-[#a05b39]',
};
export function DocumentReportHeader({
  doc,
  editing,
  title,
  onTitleChange,
}: {
  doc: DepartmentDocument;
  editing: boolean;
  title: string;
  onTitleChange: (title: string) => void;
}) {
  const metadata = [
    ['작성 부서', departmentName[doc.department]],
    ['작성자', doc.author],
    ['최종 수정', doc.updatedAt.slice(0, 10).replaceAll('-', '.')],
    ['문서 유형', kindLabels[doc.kind]],
  ];
  return (
    <header className="relative border-b border-[#e5e0d8] bg-[#faf8f4] px-6 pt-7 pb-6 sm:px-12 sm:pt-10 sm:pb-8">
      <div aria-hidden className="absolute inset-x-0 top-0 h-1 bg-primary" />
      <div className="mb-9 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3 text-primary">
          <FileText size={23} strokeWidth={1.4} />
          <div>
            <span className="block text-sm font-bold tracking-[0.15em]">
              PAPERS
            </span>
            <span className="block text-[10px] tracking-[0.08em] text-[#9b8d7c]">
              DEPARTMENT DOCUMENT
            </span>
          </div>
        </div>
        <Badge
          variant="outline"
          className={cn(
            'gap-1.5 rounded-lg px-2.5 py-1 text-xs',
            statusTone[doc.status],
          )}
        >
          {doc.status === '확정' && <Check size={12} />}
          {doc.status}
        </Badge>
      </div>
      <div className="mb-3 flex items-center gap-2 text-xs text-[#8a7764]">
        <span>{departmentName[doc.department]}</span>
        <span aria-hidden>/</span>
        <span>{kindLabels[doc.kind]}</span>
      </div>
      {editing ? (
        <Input
          aria-label="문서 제목"
          value={title}
          onChange={(e) => onTitleChange(e.target.value)}
          maxLength={120}
          className="h-auto min-h-14 rounded-xl border-[#ded5c8] bg-white py-3 text-2xl md:text-2xl font-semibold"
        />
      ) : (
        <h1 className="max-w-[720px] text-[28px] leading-[1.45] font-bold tracking-tight text-[#302820] sm:text-[34px] [overflow-wrap:anywhere]">
          {doc.title}
        </h1>
      )}
      {doc.kind !== 'general' && (
        <div className="mt-4 flex items-center gap-1.5 text-xs text-muted-foreground">
          <LockKeyhole size={12} />
          자동 생성된 읽기 전용 문서
        </div>
      )}
      <dl className="mt-8 grid grid-cols-2 gap-x-5 gap-y-4 border-t border-[#e5e0d8] pt-5 sm:grid-cols-4">
        {metadata.map(([label, value]) => (
          <div key={label} className="min-w-0">
            <dt className="mb-1.5 text-[10px] tracking-wide text-[#9b8d7c]">
              {label}
            </dt>
            <dd className="m-0 text-xs leading-relaxed font-medium text-[#544b40] [overflow-wrap:anywhere]">
              {value}
            </dd>
          </div>
        ))}
      </dl>
    </header>
  );
}
