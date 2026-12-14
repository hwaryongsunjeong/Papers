'use client';
import { z } from 'zod';
import { useStored } from '@/features/workspace/hooks/useStored';
import { toast } from '@/store/toast-store';
import { departmentDocuments } from '../__fixtures__/board';
import {
  departmentDocumentSchema,
  type DepartmentDocument,
  type Stage,
} from '../schemas/board';
import { usePreviewIdentity } from './usePreviewIdentity';
import {
  courseReportDocument,
  type CourseReport,
} from '@/features/course-logs/utils/report';
import {
  canEditDocument,
  canReadDocument,
  canTransition,
} from '../utils/board';
const listSchema = z.array(departmentDocumentSchema);
// Screen-only repository. Backend integration replaces this boundary, not presentation components.
export function useDepartmentDocuments() {
  const { identity, ready } = usePreviewIdentity();
  const [stored, save] = useStored<unknown>(
    'v8-department-documents',
    departmentDocuments,
  );
  const parsed = listSchema.safeParse(stored);
  const documents = parsed.success ? parsed.data : departmentDocuments;
  const persist = (
    update: (current: DepartmentDocument[]) => DepartmentDocument[],
  ) => {
    let applied = false;
    const saved = save((current: unknown) => {
      const result = listSchema.safeParse(current);
      const docs = result.success ? result.data : departmentDocuments;
      const next = update(docs);
      applied = next !== docs;
      return next;
    });
    if (!saved) toast.error('저장하지 못했어요. 다시 시도해 주세요.');
    return saved && applied;
  };
  return {
    documents,
    ready,
    identity,
    create(
      title: string,
      body: string,
      extra?: Pick<DepartmentDocument, 'sections' | 'templateId'>,
    ) {
      if (identity.role === 'ADMIN' || !identity.department) return null;
      const id = `v8-${crypto.randomUUID()}`;
      const doc: DepartmentDocument = {
        id,
        department: identity.department,
        kind: 'general',
        status: '작성',
        title,
        body,
        author: identity.role === 'LEAD' ? '김민서' : '이서준',
        updatedAt: new Date().toISOString(),
        reason: '',
        ...extra,
      };
      return persist((current) => [...current, doc]) ? id : null;
    },
    /** 과목 분석 리포트: 스냅샷으로 확정 문서를 만든다 */
    createCourseReport(report: CourseReport) {
      const doc = courseReportDocument(
        identity,
        report,
        `v8-${crypto.randomUUID()}`,
      );
      if (!doc) return null;
      return persist((current) => [...current, doc]) ? doc.id : null;
    },
    createLabReport(
      title: string,
      body: string,
      labReport?: DepartmentDocument['labReport'],
    ) {
      if (identity.department !== 'lab' || identity.role === 'ADMIN')
        return null;
      const id = `v8-${crypto.randomUUID()}`;
      const doc: DepartmentDocument = {
        id,
        department: 'lab',
        kind: 'lab_report',
        labReport,
        status: '확정',
        title,
        body,
        author: identity.role === 'LEAD' ? '김민서' : '이서준',
        updatedAt: new Date().toISOString(),
        reason: '',
      };
      return persist((current) => [...current, doc]) ? id : null;
    },
    edit(
      id: string,
      patch: Partial<
        Pick<
          DepartmentDocument,
          | 'title'
          | 'body'
          | 'sections'
          | 'priority'
          | 'reviewer'
          | 'cc'
          | 'templateId'
        >
      >,
    ) {
      return persist((current) => {
        const doc = current.find((d) => d.id === id);
        return doc && canEditDocument(identity, doc)
          ? current.map((d) =>
              d.id === id
                ? { ...d, ...patch, updatedAt: new Date().toISOString() }
                : d,
            )
          : current;
      });
    },
    saveComments(
      id: string,
      comments: NonNullable<DepartmentDocument['comments']>,
    ) {
      return persist((current) => {
        const doc = current.find((d) => d.id === id);
        if (
          !doc ||
          doc.status === '확정' ||
          !canReadDocument(identity, doc) ||
          identity.role === 'ADMIN'
        )
          return current;
        const actor = identity.role === 'LEAD' ? '김민서' : '이서준';
        if (
          identity.role !== 'LEAD' &&
          doc.author !== actor &&
          !doc.cc?.includes(actor)
        )
          return current;
        return current.map((d) => (d.id === id ? { ...d, comments } : d));
      });
    },
    transition(id: string, target: Stage, reason = '') {
      return persist((current) => {
        const doc = current.find((d) => d.id === id);
        if (
          !doc ||
          !canTransition(identity, doc, target) ||
          (target === '반려' && !reason.trim())
        )
          return current;
        return current.map((d) =>
          d.id === id
            ? {
                ...d,
                status: target,
                reason: target === '반려' ? reason.trim() : d.reason,
                updatedAt: new Date().toISOString(),
              }
            : d,
        );
      });
    },
  };
}
