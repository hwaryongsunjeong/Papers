'use client';
import {
  canManageCompany,
  canWorkInSpace,
} from '@/features/company/model/permissions';

import {
  useProduct,
  statusLabel,
} from '@/features/workspace/model/ProductProvider';
import { ServerMoveDialog } from './ServerMoveDialog';
import { useRef, useState } from 'react';
import Link from 'next/link';
import {
  ArrowRight,
  ChevronLeft,
  ChevronRight,
  Eye,
  Save,
  UserRound,
  CheckCheck,
  CircleDashed,
  Clock3,
  Ellipsis,
  Plus,
  Search,
  Undo2,
} from 'lucide-react';
import { Workspace } from '@/features/workspace/components/UI';
import { useBoardDocuments } from '@/features/documents/model/documentCatalog';
import {
  useDocument,
  transition,
  destinations,
} from '@/features/documents/model/useDocument';
import { documents } from '@/features/home/model/sample';
import { boardReference } from '@/features/board/model/boardReference';
import { OptionSelect } from '@/components/ui/option-select';
import '@/styles/board.css';
import { UserAvatar } from '@/components/common/UserAvatar';
import { useStored } from '@/features/workspace/model/useStored';
import {
  initialReviewMembers,
  type ReviewMember,
} from '@/features/documents/model/reviewMembers';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import {
  Dialog,
  DialogContent,
  DialogTitle,
  DialogDescription,
} from '@/components/ui/dialog';

const lanes = [
  {
    status: '작성한 문서',
    icon: CircleDashed,
    tone: 'text-[var(--pb-draft-fg)]',
  },
  { status: '검토대기', icon: Clock3, tone: 'text-[var(--pb-review-fg)]' },
  { status: '확정', icon: CheckCheck, tone: 'text-[var(--pb-approved-fg)]' },
  { status: '반려', icon: Undo2, tone: 'text-[var(--pb-rejected-fg)]' },
] as const;
type Move = { id: string; target: string };
function MoveDialog({
  space,
  move,
  close,
}: {
  space: string;
  move: Move;
  close: () => void;
}) {
  const [doc, save] = useDocument(space, move.id);
  const [members] = useStored<ReviewMember[]>(
    `/spaces/${encodeURIComponent(space)}/members`,
    initialReviewMembers,
  );
  const reviewers = members.filter((member) => member.role === '팀장');
  const [reason, setReason] = useState(''),
    [reviewer, setReviewer] = useState(doc.reviewer),
    [error, setError] = useState('');
  const review = move.target === '검토대기',
    reject = move.target === '반려';
  const validReviewer = reviewers.some((member) => member.name === reviewer);
  return (
    <Dialog
      open
      onOpenChange={(open) => {
        if (!open) close();
      }}
    >
      <DialogContent
        className="max-h-[90dvh] overflow-y-auto [overflow-wrap:anywhere]"
        onPointerDownOutside={(event) => event.preventDefault()}
        onCloseAutoFocus={(event) => {
          event.preventDefault();
          const card = document.querySelector(
            '[data-doc-id="' + CSS.escape(move.id) + '"]',
          );
          (
            card?.querySelector<HTMLElement>('button') ??
            card?.querySelector<HTMLElement>('a')
          )?.focus();
        }}
      >
        <DialogTitle>{review ? '검토 요청' : move.target}</DialogTitle>
        <DialogDescription>{doc.title.trim() || '제목 없음'}</DialogDescription>
        <form
          className="grid gap-4"
          onSubmit={(e) => {
            e.preventDefault();
            if (review && !validReviewer) {
              setError('현재 팀장 중에서 리뷰어를 다시 선택해 주세요.');
              return;
            }
            const next = transition(doc, move.target, reviewer, reason);
            if (!next) {
              setError('문서 상태와 입력값을 다시 확인해 주세요.');
              return;
            }
            if (!save(next)) {
              setError('저장 공간을 확인한 뒤 다시 시도해 주세요.');
              return;
            }
            close();
          }}
        >
          {review && (
            <label className="grid gap-2">
              리뷰어
              <select
                required
                value={reviewer}
                onChange={(e) => setReviewer(e.target.value)}
                className="h-11 rounded-xl border border-solid border-border px-3"
              >
                <option value="">팀장을 선택해 주세요</option>
                {reviewer &&
                  !reviewers.some((member) => member.name === reviewer) && (
                    <option value={reviewer} disabled>
                      {reviewer} (현재 선택 불가)
                    </option>
                  )}
                {reviewers.map((member) => (
                  <option key={member.name} value={member.name}>
                    {member.name}
                  </option>
                ))}
              </select>
            </label>
          )}
          {reject && (
            <label className="grid gap-2">
              반려 사유
              <textarea
                required
                value={reason}
                onChange={(e) => setReason(e.target.value)}
                className="min-h-24 rounded-xl border border-solid border-border p-3"
              />
            </label>
          )}
          {error && <p role="alert">{error}</p>}
          <div className="flex justify-end gap-2">
            <Button type="button" variant="outline" onClick={close}>
              취소
            </Button>
            <Button
              type="submit"
              disabled={
                (review && !validReviewer) || (reject && !reason.trim())
              }
            >
              {review ? '검토 요청' : move.target}
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}
export function Board({ space, base }: { space: string; base: string }) {
  const product = useProduct();
  const previewDocs = useBoardDocuments(space);
  const docs = product
    ? (product.space?.docs ?? []).map((doc) => ({
        ...doc,
        status: statusLabel[doc.status],
        priority: undefined as string | undefined,
        reason: doc.currentReason ?? '',
        reviewer: product.members.find((m) => m.id === doc.reviewerId)?.name,
      }))
    : previewDocs;
  const nextFor = (id: string, status: string) => {
    if (!product) return destinations(status);
    const doc = product.space?.docs.find((d) => d.id === id);
    if (!doc) return [];
    const user = product.account.user!.id;
    if (doc.authorId === user && ['draft', 'rejected'].includes(doc.status))
      return ['검토대기'];
    if (
      doc.status === 'review' &&
      doc.reviewerId === user &&
      product.space?.role === 'leader'
    )
      return ['확정', '반려'];
    return [];
  };
  const dragged = useRef(false);
  const [query, search] = useState(''),
    [move, setMove] = useState<Move | null>(null),
    [drag, setDrag] = useState(''),
    [over, setOver] = useState('');
  const [priority, setPriority] = useState('전체'),
    [type, setType] = useState('전체'),
    [author, setAuthor] = useState('전체'),
    [date, setDate] = useState(product ? '전체' : '이번 주');
  const [today] = useState(() => new Date().setHours(0, 0, 0, 0));
  const [collapsed, setCollapsed] = useState<string[]>([]);
  const [laneSort, setLaneSort] = useState<Record<string, boolean>>({});
  const dragging = docs.find((d) => d.id === drag);
  return (
    <Workspace title="보드" space={space}>
      {canManageCompany(product?.space) && (
        <p className="mb-4 text-sm text-muted-foreground">
          관리자는 구성원과 부서를 관리해요. 문서는 작성자·리뷰어·참조자에게만
          표시됩니다.
        </p>
      )}
      <div className="boardFilters">
        {!product && (
          <OptionSelect
            surface="workspace"
            label="우선순위"
            value={priority}
            onChange={setPriority}
            options={['전체', '높음', '보통', '낮음'].map((value) => ({
              value,
              label: '우선순위  ' + value,
            }))}
          />
        )}
        <OptionSelect
          surface="workspace"
          label="유형"
          value={type}
          onChange={setType}
          options={[
            '전체',
            ...new Set(
              docs.map((doc) => boardReference[doc.id]?.label || '문서'),
            ),
          ].map((value) => ({ value, label: '유형  ' + value }))}
        />
        <OptionSelect
          surface="workspace"
          label="작성자"
          value={author}
          onChange={setAuthor}
          options={(product
            ? ['전체', ...product.members.map((m) => m.name)]
            : ['전체', '이', '정', '김', '안']
          ).map((value) => ({
            value,
            label:
              '작성자  ' +
              ({ 이: '이승열', 정: '정하린', 김: '김도윤', 안: '안지호' }[
                value
              ] || value),
          }))}
        />
        <OptionSelect
          surface="workspace"
          label="수정일"
          value={date}
          onChange={setDate}
          options={['전체', '이번 주', '오늘'].map((value) => ({
            value,
            label: '수정일  ' + value,
          }))}
        />
        <label className="librarySearch boardSearch">
          <Search size={16} />
          <Input
            type="search"
            aria-label="보드 문서 검색"
            placeholder="제목·작성자 검색"
            value={query}
            onChange={(e) => search(e.target.value)}
            className="border-0 bg-transparent shadow-none focus-visible:ring-0"
          />
        </label>
      </div>
      <div className="boardScroll">
        <div
          className="boardLanes"
          style={{
            gridTemplateColumns: lanes
              .map((lane) =>
                collapsed.includes(lane.status) ? '64px' : 'minmax(240px, 1fr)',
              )
              .join(' '),
          }}
          aria-label="문서 칸반"
        >
          {lanes.map(({ status, tone }) => {
            const cards = docs
              .filter((d) => {
                const ref = boardReference[d.id];
                const remoteDoc = product?.space?.docs.find(
                  (doc) => doc.id === d.id,
                );
                const authorName =
                  product?.members.find((m) => m.id === remoteDoc?.authorId)
                    ?.name ?? '';
                const names = product
                  ? authorName
                  : (ref?.members || ['이'])
                      .map(
                        (name) =>
                          ({
                            이: '이승열',
                            정: '정하린',
                            김: '김도윤',
                            안: '안지호',
                          })[name] || name,
                      )
                      .join(' ');
                return (
                  d.status === status &&
                  (d.title + ' ' + names)
                    .toLowerCase()
                    .includes(query.trim().toLowerCase()) &&
                  (priority === '전체' ||
                    (d.priority || ref?.priority || '보통') === priority) &&
                  (type === '전체' || (ref?.label || '문서') === type) &&
                  (author === '전체' ||
                    (product
                      ? authorName === author
                      : (ref?.members || ['이']).includes(author))) &&
                  (product
                    ? date === '전체' ||
                      new Date(remoteDoc?.updatedAt ?? 0).getTime() >=
                        today - (date === '이번 주' ? 6 * 86400000 : 0)
                    : date !== '오늘' || !ref?.note.includes('어제'))
                );
              })
              .sort((a, b) =>
                laneSort[status] ? a.title.localeCompare(b.title) : 0,
              );
            const isCollapsed = collapsed.includes(status);
            const allowed =
              dragging &&
              nextFor(dragging.id, dragging.status).includes(status);
            return (
              <section
                key={status}
                aria-label={status}
                data-lane={status}
                className={
                  'boardLane ' +
                  (isCollapsed ? 'isCollapsed ' : '') +
                  (allowed && over === status ? 'ring-2 ring-primary' : '')
                }
                onDragOver={(e) => {
                  if (allowed) {
                    e.preventDefault();
                    e.dataTransfer.dropEffect = 'move';
                    setOver(status);
                  }
                }}
                onDrop={(e) => {
                  e.preventDefault();
                  if (allowed) setMove({ id: drag, target: status });
                  setDrag('');
                  setOver('');
                }}
              >
                <header className="boardLaneHeading">
                  <i className={'laneDot ' + tone} />
                  <h2>{status}</h2>
                  <Badge
                    variant="secondary"
                    className="size-[26px] justify-center rounded-full border-0 bg-white p-0"
                  >
                    {cards.length}
                  </Badge>

                  <Button
                    variant="ghost"
                    size="icon"
                    className="laneCollapse"
                    aria-label={status + (isCollapsed ? ' 펼치기' : ' 접기')}
                    onClick={() =>
                      setCollapsed((current) =>
                        current.includes(status)
                          ? current.filter((value) => value !== status)
                          : [...current, status],
                      )
                    }
                  >
                    {isCollapsed ? <ChevronRight /> : <ChevronLeft />}
                  </Button>

                  {!isCollapsed && (
                    <DropdownMenu>
                      <DropdownMenuTrigger asChild>
                        <Button
                          variant="ghost"
                          size="icon"
                          aria-label={status + ' 메뉴'}
                        >
                          <Ellipsis />
                        </Button>
                      </DropdownMenuTrigger>
                      <DropdownMenuContent
                        className="boardActionMenu"
                        align="end"
                      >
                        <DropdownMenuItem
                          onSelect={() =>
                            setLaneSort((current) => ({
                              ...current,
                              [status]: !current[status],
                            }))
                          }
                        >
                          {laneSort[status]
                            ? '기본 순서로 보기'
                            : '제목순으로 보기'}
                        </DropdownMenuItem>
                      </DropdownMenuContent>
                    </DropdownMenu>
                  )}
                </header>
                {!isCollapsed && (
                  <div className="boardCardList">
                    {status === '작성한 문서' &&
                      (!product || canWorkInSpace(product.space)) && (
                        <Button
                          variant="outline"
                          asChild
                          className="boardCreate"
                        >
                          <Link href={base + '/docs/new/edit'}>
                            <Plus />새 보고서
                          </Link>
                        </Button>
                      )}

                    {cards.map((doc) => {
                      const seed = documents.find((row) => row[0] === doc.id);
                      const next = nextFor(doc.id, status);
                      const title = doc.title.trim() || '제목 없음';
                      const ref = boardReference[doc.id];
                      const remote = product?.space?.docs.find(
                        (d) => d.id === doc.id,
                      );
                      const remoteNames = remote
                        ? [remote.authorId, ...remote.referenceIds].map(
                            (id) =>
                              product?.members.find((m) => m.id === id)?.name ||
                              '구성원',
                          )
                        : [];
                      const docPriority =
                        doc.priority || ref?.priority || '보통';
                      return (
                        <Card
                          key={doc.id}
                          data-doc-id={doc.id}
                          draggable={!!next.length}
                          data-dragging={drag === doc.id}
                          onDragStart={(e) => {
                            dragged.current = true;
                            document.body.dataset.boardDragging = 'true';
                            setDrag(doc.id);
                            e.dataTransfer.setData('text/plain', doc.id);
                            e.dataTransfer.effectAllowed = 'move';
                          }}
                          onDragEnd={() => {
                            delete document.body.dataset.boardDragging;
                            window.setTimeout(() => {
                              dragged.current = false;
                            }, 200);
                            setDrag('');
                            setOver('');
                          }}
                          className="boardDocumentCard gap-3 rounded-[18px] border-0 p-5 shadow-[0_2px_5px_#18181b05]"
                        >
                          <div className="boardCardMeta">
                            <span
                              className="boardType"
                              style={{
                                color: `var(--pb-${ref?.tone || 'daily'}-fg)`,
                                background: `var(--pb-${ref?.tone || 'daily'}-bg)`,
                              }}
                            >
                              {ref?.label || seed?.[3] || '문서'}
                            </span>
                            <span>
                              {!product && (
                                <>
                                  <i data-priority={docPriority} />
                                  {docPriority}
                                </>
                              )}
                            </span>
                          </div>
                          <div className="boardCardTitle">
                            <Link
                              draggable={false}
                              onClick={(event) => {
                                if (dragged.current) event.preventDefault();
                              }}
                              aria-label={title + ' ' + doc.status}
                              className={
                                'min-w-0 grow text-[15px] font-semibold [overflow-wrap:anywhere] no-underline hover:underline' +
                                (doc.title.trim() ? '' : ' min-h-11')
                              }
                              href={
                                ref?.tone === 'reaction'
                                  ? base + '/reports/week4'
                                  : base +
                                    '/docs/' +
                                    encodeURIComponent(doc.id) +
                                    (status === '작성한 문서' ? '/edit' : '')
                              }
                            >
                              {title}
                            </Link>
                            {!!next.length && (
                              <DropdownMenu>
                                <DropdownMenuTrigger asChild>
                                  <Button
                                    variant="ghost"
                                    size="icon"
                                    aria-label={title + ' 상태 변경'}
                                  >
                                    <Ellipsis />
                                  </Button>
                                </DropdownMenuTrigger>
                                <DropdownMenuContent
                                  className="boardActionMenu"
                                  align="end"
                                >
                                  {next.map((target) => (
                                    <DropdownMenuItem
                                      key={target}
                                      onSelect={() =>
                                        setMove({ id: doc.id, target })
                                      }
                                    >
                                      <ArrowRight />
                                      {target === '검토대기'
                                        ? '검토 요청'
                                        : target}
                                    </DropdownMenuItem>
                                  ))}
                                </DropdownMenuContent>
                              </DropdownMenu>
                            )}
                          </div>
                          <p className="boardSummary">
                            {ref?.summary ||
                              doc.body
                                ?.split('\n')
                                .find((line) => line.trim()) ||
                              '문서의 내용을 작성해 주세요.'}
                          </p>
                          {status === '반려' && (
                            <div className="boardRejection">
                              <b>반려 사유</b>
                              <p>
                                {doc.reason ||
                                  '원인 분석 근거가 빠졌어요. 지난 점검 로그를 추가해 주세요.'}
                              </p>
                            </div>
                          )}
                          <footer className="boardCardFooter">
                            <div>
                              {(product
                                ? remoteNames
                                : ref?.members || ['이']
                              ).map((name) => (
                                <UserAvatar
                                  key={name}
                                  name={name}
                                  size="stack"
                                />
                              ))}
                            </div>
                            <span>
                              {status === '확정' ? (
                                <Eye size={13} />
                              ) : status === '작성한 문서' ? (
                                <Save size={13} />
                              ) : status === '반려' ? (
                                <Undo2 size={13} />
                              ) : (
                                <UserRound size={13} />
                              )}{' '}
                              {ref?.note ||
                                (status === '검토대기'
                                  ? doc.reviewer || '검토 요청'
                                  : '저장됨')}
                            </span>
                          </footer>
                        </Card>
                      );
                    })}
                    {!cards.length && (
                      <p className="rounded-lg border border-dashed border-border py-5 text-center text-xs text-muted-foreground">
                        {query ? '검색 결과가 없어요' : '문서가 없어요'}
                      </p>
                    )}
                  </div>
                )}
              </section>
            );
          })}
        </div>
      </div>
      {move && (
        <>
          {product ? (
            <ServerMoveDialog
              id={move.id}
              target={move.target}
              close={() => setMove(null)}
            />
          ) : (
            <MoveDialog space={space} move={move} close={() => setMove(null)} />
          )}
        </>
      )}
    </Workspace>
  );
}
