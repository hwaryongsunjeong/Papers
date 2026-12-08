'use client';
import Link from 'next/link';
import { ArrowLeft, Pencil } from 'lucide-react';
import {
  Button,
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from '@/components/ui';
import { DynamicEditor } from '@/features/editor/components/DynamicEditor';
import { useDepartmentViewer } from '../hooks/useDepartmentViewer';
import { departmentName } from '../utils/identity';
import { DocumentReportHeader } from './DocumentReportHeader';
export function DepartmentDocumentViewer({ id }: { id: string }) {
  const model = useDepartmentViewer(id);
  const { doc, identity } = model;
  if (!doc)
    return (
      <section className="mx-auto grid max-w-lg gap-4 py-20 text-center">
        <h1 className="text-xl font-semibold">문서를 열 수 없어요</h1>
        <p>문서가 없거나 접근 권한이 없어요.</p>
        <Link href="/" className="text-primary underline">
          홈으로 돌아가기
        </Link>
      </section>
    );
  return (
    <section data-workspace className="flex flex-col gap-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Link
          href={`/departments/${doc.department}/board`}
          className="inline-flex items-center gap-2 text-sm text-muted-foreground"
        >
          <ArrowLeft size={16} />
          {departmentName[doc.department]}{' '}
          {identity.role === 'CEO' ? '보고함' : '칸반'}
        </Link>
        <div className="flex flex-wrap gap-2">
          {model.editing ? (
            <>
              <span
                role="status"
                className="self-center text-xs text-muted-foreground"
              >
                {model.dirty || model.error ? '저장 확인 필요' : '자동 저장됨'}
              </span>
              {model.error && (
                <Button variant="outline" onClick={model.retry}>
                  다시 저장
                </Button>
              )}
              <Button onClick={model.finish}>편집 마치기</Button>
            </>
          ) : (
            <>
              {model.canEdit && (
                <Button variant="outline" onClick={model.beginEdit}>
                  <Pencil size={14} />
                  수정
                </Button>
              )}
              {doc.kind !== 'general' && identity.role !== 'CEO' && (
                <span title="자동 생성 문서는 수정할 수 없어요.">
                  <Button variant="outline" disabled>
                    수정 불가
                  </Button>
                </span>
              )}
              {identity.role !== 'CEO' &&
                doc.kind === 'general' &&
                ['작성', '반려'].includes(doc.status) && (
                  <Button onClick={() => model.changeStatus('검토')}>
                    {doc.status === '반려' ? '다시 검토 요청' : '검토 요청'}
                  </Button>
                )}
              {identity.role === 'LEAD' &&
                doc.kind === 'general' &&
                doc.status === '검토' && (
                  <>
                    <Button
                      variant="outline"
                      onClick={() => model.setRejecting(true)}
                    >
                      반려
                    </Button>
                    <Button onClick={() => model.changeStatus('확정')}>
                      승인
                    </Button>
                  </>
                )}
            </>
          )}
        </div>
      </div>
      <div className="rounded-xl bg-[#f3f2ef] p-3 sm:p-6 lg:p-8">
        <article
          aria-label="문서 보고서"
          className="mx-auto w-full max-w-[960px] overflow-hidden rounded-xl border border-[#e2ddd5] bg-white"
        >
          <DocumentReportHeader
            doc={doc}
            editing={model.editing}
            title={model.title}
            onTitleChange={model.setTitle}
          />
          <div className="px-6 py-8 sm:px-12 sm:py-10">
            {doc.reason && (
              <aside className="mb-7 rounded-xl border border-[#efd9cb] bg-[#fdf1ea] p-5 text-sm text-[#994016]">
                <b>{doc.status === '반려' ? '반려 사유' : '이전 반려 사유'}</b>
                <p className="mt-1 whitespace-pre-wrap">{doc.reason}</p>
              </aside>
            )}
            {model.error && (
              <p role="alert" className="mb-4 text-sm text-destructive">
                {model.error}
              </p>
            )}
            <div className="mb-6 flex items-center gap-3" aria-hidden>
              <span className="text-[10px] font-semibold tracking-[0.14em] text-[#9b8d7c]">
                본문
              </span>
              <span className="h-px flex-1 bg-[#ece8e2]" />
            </div>
            <div className="min-h-[280px] [&_.bn-editor]:bg-transparent [&_.bn-editor]:px-0 [&_.bn-editor]:text-[15px] [&_.bn-editor]:leading-[1.9]">
              <DynamicEditor
                key={`${doc.id}:${model.editing}`}
                body={model.editing ? model.content.body : doc.body}
                sections={model.editing ? model.content.sections : doc.sections}
                editable={model.editing}
                toolbar={model.editing}
                onChange={(change) => {
                  return model.setContent(change);
                }}
              />
            </div>
          </div>
          <footer className="flex flex-wrap items-center justify-between gap-2 border-t border-[#ece8e2] px-6 py-5 text-[10px] tracking-wide text-[#9b8d7c] sm:px-12">
            <span>PAPERS · {departmentName[doc.department]}</span>
            <span>내부 공유 문서</span>
          </footer>
        </article>
      </div>
      <Dialog open={model.rejecting} onOpenChange={model.setRejecting}>
        <DialogContent className="rounded-xl">
          <DialogHeader>
            <DialogTitle>문서를 반려할까요?</DialogTitle>
            <DialogDescription>
              작성자가 보완할 내용을 알려 주세요. 문서는 반려 칸으로 이동하며
              사유가 함께 전달됩니다.
            </DialogDescription>
          </DialogHeader>
          <form
            className="grid gap-4"
            onSubmit={(e) => {
              e.preventDefault();
              model.changeStatus('반려');
            }}
          >
            <label className="grid gap-2 text-sm">
              반려 사유
              <textarea
                className="min-h-28 rounded-xl border border-input p-3"
                value={model.reason}
                onChange={(e) => model.setReason(e.target.value)}
                required
                autoFocus
              />
            </label>
            {model.error && <p role="alert">{model.error}</p>}
            <div className="flex justify-end gap-2">
              <Button
                type="button"
                variant="outline"
                onClick={() => model.setRejecting(false)}
              >
                취소
              </Button>
              <Button type="submit">반려</Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>
    </section>
  );
}
