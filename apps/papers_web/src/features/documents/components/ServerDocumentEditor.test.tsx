import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { renderToStaticMarkup } from 'react-dom/server';
import { expect, it, vi } from 'vitest';
import { ServerDocumentEditor } from './ServerDocumentEditor';
import type { ConnectedState } from '@/features/workspace/hooks/useConnectedWorkspace';
import type { ServerDocument } from '@/lib/api/client';

vi.mock('next/dynamic', () => ({ default: () => () => null }));

const doc: ServerDocument = {
  id: 'doc',
  title: '12월 첫째 주 보고',
  content: { schemaVersion: 1, blocks: [] },
  body: '',
  version: 1,
  status: 'draft',
  authorId: 'author',
  reviewerId: null,
  referenceIds: [],
  currentReason: null,
};
const member = (id: string, name: string, role: string) => ({
  id,
  name,
  role,
  status: 'active',
});
function render(
  patch: Partial<ServerDocument> = {},
  extra: Record<string, unknown> = {},
) {
  const current = { ...doc, ...patch };
  const viewer = (extra.viewer as string) ?? 'author';
  const state = {
    account: { user: { id: viewer, name: viewer }, csrfToken: 'csrf' },
    members: [
      member('author', '작성자', 'member'),
      member('lead', '검토 팀장', 'leader'),
      member('peer', '참조 동료', 'member'),
    ],
    doc: current,
    space: { id: 'space', name: '공간', role: extra.role ?? 'leader' },
    canEdit:
      viewer === current.authorId &&
      ['draft', 'rejected'].includes(current.status),
    busy: false,
    dirty: false,
    conflict: false,
    comments: [],
    history: [],
    templates: [],
    blocks: [],
    replyTo: '',
    commentBody: '',
    uncertainComment: null,
    editorActions: { current: null },
    ...extra,
  } as unknown as ConnectedState;
  return renderToStaticMarkup(
    <QueryClientProvider client={new QueryClient()}>
      <ServerDocumentEditor state={state} onBack={vi.fn()} />
    </QueryClientProvider>,
  );
}
const button = (html: string, label: string) =>
  (
    html.match(/<button\b[^>]*>(?:(?!<\/button>)[\s\S])*<\/button>/g) ?? []
  ).find((tag) => tag.replace(/<[^>]+>/g, '').trim() === label);

it('작성자의 문서는 디자인 에디터 구성으로 보인다', () => {
  const html = render();
  for (const name of [
    'writeBreadcrumb',
    'writeStatus',
    'writeHeaderActions',
    'documentStage',
    'writeSidebar',
    'writePeopleField',
  ])
    expect(html).toContain(name);
  expect(html).toMatch(/<article class="paper"/);
  expect(html).toContain('aria-label="문서 제목"');
  expect(html).toContain('작성 중');
  expect(html).toContain('리뷰어 · 팀장 1명');
  expect(html).toContain('참조자 · 댓글 가능');
  expect(html).not.toContain('우선순위');
  expect(html).not.toContain('<select');
});

it('검토 요청은 상단에 있고 리뷰어를 정해 저장해야 누를 수 있다', () => {
  const header = (html: string) =>
    html.slice(html.indexOf('writeHeaderActions'), html.indexOf('editorSplit'));
  expect(button(header(render()), '검토 요청')).toContain('disabled=""');
  expect(
    button(header(render({ reviewerId: 'lead' })), '검토 요청'),
  ).not.toContain('disabled=""');
  expect(
    button(
      header(render({ reviewerId: 'lead' }, { dirty: true })),
      '검토 요청',
    ),
  ).toContain('disabled=""');
});

it('선택한 리뷰어와 참조자는 이름 뱃지로 보인다', () => {
  const html = render({ reviewerId: 'lead', referenceIds: ['peer'] });
  expect(html).toContain('aria-label="검토 팀장 리뷰어 제거"');
  expect(html).toContain('aria-label="참조 동료 참조자 제거"');
});

it('검토 중인 문서를 리뷰어가 열면 읽기 카드와 코멘트, 확정·반려가 보인다', () => {
  const html = render(
    { status: 'review', reviewerId: 'lead' },
    { viewer: 'lead' },
  );
  expect(html).toContain('data-document-paper="read"');
  expect(html).toContain('12월 첫째 주 보고');
  expect(html).toContain('코멘트');
  expect(button(html, '확정')).toBeDefined();
  expect(button(html, '반려')).toBeDefined();
  expect(html).not.toContain('aria-label="문서 제목"');
});

it('팀장이 아니게 된 리뷰어에게는 확정·반려를 보여주지 않는다', () => {
  const html = render(
    { status: 'review', reviewerId: 'lead' },
    { viewer: 'lead', role: 'member' },
  );
  expect(button(html, '확정')).toBeUndefined();
  expect(button(html, '반려')).toBeUndefined();
});
