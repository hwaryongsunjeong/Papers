'use client';
import { homeKey } from '@/features/home/api/home-v2';
import { libraryKey } from '@/features/catalog/api/library-v2';
import { z } from 'zod';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useAuthenticatedIdentity } from '@/features/auth/components/WorkspaceAuth';
import {
  listDocumentsV2,
  createDocumentV2,
  importDocumentV2,
  previewUploadReportV2,
  documentListKey,
  documentDetailKey,
} from '@/features/documents/api/documents-v2';
import { legacyBlocks } from '@/features/editor/utils/editorContent';
import {
  documentBodySchema,
  uploadReportBlocks,
  type UploadReport,
  type ImportDocumentRequest,
} from '@papers/schemas';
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
import { learningReportDocument } from '@/features/learning/api/documents';
import type { LearningReportData } from '@papers/schemas';
import {
  canEditDocument,
  canReadDocument,
  canTransition,
} from '../utils/board';
const listSchema = z.array(departmentDocumentSchema);
// Screen-only repository. Backend integration replaces this boundary, not presentation components.
export function useDepartmentDocuments() {
  const { identity, ready } = usePreviewIdentity();
  const session = useAuthenticatedIdentity();
  const client = useQueryClient();
  const query = useQuery({
    queryKey: [...documentListKey, session?.user.id],
    queryFn: ({ signal }) => listDocumentsV2(signal),
    enabled: !!session,
    retry: false,
  });
  const [stored, save] = useStored<unknown>(
    'v8-department-documents',
    departmentDocuments,
  );
  const parsed = listSchema.safeParse(stored);
  const stage = {
    draft: '작성',
    review: '검토',
    confirmed: '확정',
    rejected: '반려',
  } as const;
  const documents: DepartmentDocument[] = session
    ? (query.data ?? []).map((doc) => ({
        id: doc.id,
        department: doc.department_key,
        kind: doc.kind,
        status: stage[doc.status],
        title: doc.title,
        body: '',
        author: doc.author.name,
        updatedAt: doc.updated_at,
        reason: '',
        reviewer: doc.reviewer?.name,
        priority:
          doc.priority === 'high'
            ? '높음'
            : doc.priority === 'low'
              ? '낮음'
              : '보통',
      }))
    : parsed.success
      ? parsed.data
      : departmentDocuments;
  const persist = (
    update: (current: DepartmentDocument[]) => DepartmentDocument[],
  ) => {
    if (session) {
      toast.error('이 기능은 아직 서버에 연결되지 않았어요.');
      return false;
    }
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
  function remember(doc: Awaited<ReturnType<typeof createDocumentV2>>) {
    client.setQueryData(documentDetailKey(doc.id), doc);
    void client.invalidateQueries({ queryKey: libraryKey });
    void client.invalidateQueries({ queryKey: documentListKey });
    void client.invalidateQueries({ queryKey: homeKey });
    return doc.id;
  }
  return {
    previewUploadReport:
      session && session.user.role !== 'ADMIN'
        ? (file: ImportDocumentRequest, signal: AbortSignal) =>
            previewUploadReportV2(file, session, signal)
        : undefined,
    async saveUploadReport(file: ImportDocumentRequest, report: UploadReport) {
      if (!session || identity.role === 'ADMIN' || !identity.department)
        throw new Error('보고서 작성 권한을 확인해 주세요.');
      return remember(
        await createDocumentV2(
          {
            title: file.title.trim(),
            body: uploadReportBlocks(file.filename, report),
          },
          session,
        ),
      );
    },
    documents,
    ready: session ? !query.isPending : ready,
    authenticated: !!session,
    starredIds: (query.data ?? [])
      .filter((doc) => doc.starred)
      .map((doc) => doc.id),
    error: session && query.isError ? query.error.message : '',
    retry: () => void query.refetch(),
    identity,
    async create(
      title: string,
      body: string,
      extra?: Pick<DepartmentDocument, 'sections' | 'templateId'>,
      file?: ImportDocumentRequest,
    ) {
      if (identity.role === 'ADMIN' || !identity.department) return null;
      if (session) {
        const blocks =
          extra?.sections?.flatMap((section) => section.blocks) ??
          (file ? [] : legacyBlocks(body));
        // Authenticated template IDs are validated and copied by Document.
        const doc = file
          ? await importDocumentV2(file, session)
          : await createDocumentV2(
              extra?.templateId
                ? { title, template_id: extra.templateId }
                : { title, body: documentBodySchema.parse(blocks) },
              session,
            );
        return remember(doc);
      }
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
    /** 과목 분석 리포트: 스냅샷으로 검토 문서를 만든다 */
    createCourseReport(report: CourseReport) {
      const doc = courseReportDocument(
        identity,
        report,
        `v8-${crypto.randomUUID()}`,
      );
      if (!doc) return null;
      return persist((current) => [...current, doc]) ? doc.id : null;
    },
    /** 학습 로그 통합본·학부모용: 서버 report_data와 같은 모양의 데이터로 검토 문서를 만든다 */
    createLearningReport(report: LearningReportData) {
      const doc = learningReportDocument(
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
        status: '검토',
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
