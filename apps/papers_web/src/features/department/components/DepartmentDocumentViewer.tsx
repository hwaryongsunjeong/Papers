'use client';
import Link from 'next/link';
import { ArrowLeft, Pencil } from 'lucide-react';
import {
  Button,
  Badge,
  Input,
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from '@/components/ui';
import { DynamicEditor } from '@/features/editor/components/DynamicEditor';
import { useDepartmentViewer } from '../hooks/useDepartmentViewer';
import { departmentName } from '../utils/identity';
import { kindLabels } from '../schemas/board';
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
      <article className="mx-auto w-full max-w-[900px] rounded-[22px] border border-border bg-white p-6 shadow-sm sm:p-10">
        <div className="mb-5 flex flex-wrap gap-2">
          <Badge variant="secondary">{doc.status}</Badge>
          {doc.kind !== 'general' && (
            <Badge variant="outline">{kindLabels[doc.kind]}</Badge>
          )}
        </div>
        {model.editing ? (
          <Input
            aria-label="문서 제목"
            value={model.title}
            onChange={(e) => model.setTitle(e.target.value)}
            maxLength={120}
          />
        ) : (
          <h1 className="text-2xl leading-snug font-bold [overflow-wrap:anywhere]">
            {doc.title}
          </h1>
        )}
        <p className="mt-4 mb-8 text-xs text-muted-foreground">
          {doc.author} · {doc.updatedAt.slice(0, 10).replaceAll('-', '.')} 수정
          · {departmentName[doc.department]}
        </p>
        {doc.reason && (
          <aside className="mb-6 rounded-xl bg-[#fdf1ea] p-4 text-sm text-[#994016]">
            <b>{doc.status === '반려' ? '반려 사유' : '이전 반려 사유'}</b>
            <p className="mt-1 whitespace-pre-wrap">{doc.reason}</p>
          </aside>
        )}
        {model.error && (
          <p role="alert" className="mb-4 text-sm text-destructive">
            {model.error}
          </p>
        )}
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
      </article>
      <Dialog open={model.rejecting} onOpenChange={model.setRejecting}>
        <DialogContent>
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
