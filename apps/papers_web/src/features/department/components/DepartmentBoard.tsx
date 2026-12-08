'use client';
import { Plus, Search, X, Inbox } from 'lucide-react';
import { Button, Input, OptionSelect } from '@/components/ui';
import { BoardLane } from '@/features/board/components/BoardLane';
import { useDepartmentBoard } from '../hooks/useDepartmentBoard';
import { departmentName, type DepartmentKey } from '../utils/identity';
import { kindLabels } from '../schemas/board';
import { DepartmentDocumentCard } from './DepartmentDocumentCard';
import { DepartmentReportGrid } from './DepartmentReportGrid';
import { CreateDepartmentDocument } from './CreateDepartmentDocument';
export function DepartmentBoard({ department }: { department: DepartmentKey }) {
  const board = useDepartmentBoard(department);
  if (!board.allowed) return <p role="status">홈으로 이동하고 있어요.</p>;
  return (
    <section
      data-workspace
      aria-labelledby="department-board-title"
      className="flex min-h-[520px] flex-1 flex-col gap-5"
    >
      <header className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <p className="mb-1 text-xs text-muted-foreground">
            {departmentName[department]} · 문서
          </p>
          <h1
            id="department-board-title"
            className="text-[28px] font-bold tracking-tight mb-0"
          >
            {board.identity.role === 'CEO' ? '보고받은 문서' : '칸반 보드'}
          </h1>
          <p className="mt-2 text-sm text-muted-foreground">
            {board.identity.role === 'CEO'
              ? '부서에서 확정한 문서를 한 장씩 살펴보세요.'
              : '함께 쓰고, 검토하고, 확정한 문서를 한곳에서 확인하세요.'}
          </p>
        </div>
        {board.identity.role === 'CEO' && (
          <div className="flex items-center gap-3 rounded-2xl bg-[#f7f3ec] px-5 py-4 text-primary">
            <Inbox size={22} />
            <div>
              <p className="text-xs text-muted-foreground">확정 보고 문서</p>
              <p className="text-2xl font-semibold">
                {board.total}
                <span className="ml-1 text-sm font-normal">건</span>
              </p>
            </div>
          </div>
        )}
      </header>
      <div className="flex flex-wrap items-center gap-2">
        <label className="flex min-w-[200px] flex-1 items-center gap-2 rounded-xl border border-input px-3 focus-within:ring-2 focus-within:ring-ring sm:max-w-[300px]">
          <Search size={16} className="text-muted-foreground" />
          <Input
            type="search"
            aria-label="문서 제목·작성자 검색"
            placeholder="제목·작성자 검색"
            value={board.query}
            onChange={(e) => board.setQuery(e.target.value)}
            className="h-10 border-0 px-0 shadow-none focus-visible:ring-0"
          />
        </label>
        <OptionSelect
          label="문서 종류"
          value={board.kind}
          onChange={board.setKind}
          options={[
            { value: 'all', label: '모든 종류' },
            ...Object.entries(kindLabels).map(([value, label]) => ({
              value,
              label,
            })),
          ]}
        />
        <OptionSelect
          label="작성자"
          value={board.author}
          onChange={board.setAuthor}
          options={[
            { value: 'all', label: '모든 작성자' },
            ...board.authors.map((value) => ({ value, label: value })),
          ]}
        />
        {(board.query || board.kind !== 'all' || board.author !== 'all') && (
          <Button variant="ghost" size="sm" onClick={board.resetFilters}>
            <X size={14} />
            초기화
          </Button>
        )}
        {board.identity.role !== 'CEO' && (
          <Button onClick={() => board.setCreating(true)}>
            <Plus size={16} />새 문서
          </Button>
        )}
        //{' '}
        <span className="ml-auto text-xs text-muted-foreground" role="status">
          // {board.found}개 문서 / 전체 {board.total}개 //{' '}
        </span>
      </div>
      {board.identity.role === 'CEO' ? (
        <DepartmentReportGrid
          documents={board.reports}
          filtered={
            !!board.query || board.kind !== 'all' || board.author !== 'all'
          }
        />
      ) : (
        <>
          <div
            className="min-h-[400px] flex-1 overflow-x-auto pb-2"
            aria-label="문서 칸반"
            tabIndex={0}
          >
            <div
              className="grid h-full min-h-[400px] gap-3"
              style={{ gridTemplateColumns: board.columns }}
            >
              {board.lanes.map((lane) => (
                <BoardLane
                  key={lane.status}
                  {...lane}
                  count={lane.cards.length}
                  highlighted={false}
                  onCollapse={() => board.toggleCollapse(lane.status)}
                  onSort={() => board.toggleSort(lane.status)}
                  empty={
                    board.total && !board.found
                      ? '검색 결과가 없어요'
                      : '문서가 없어요'
                  }
                >
                  {lane.cards.map((doc) => (
                    <DepartmentDocumentCard key={doc.id} doc={doc} />
                  ))}
                </BoardLane>
              ))}
            </div>
          </div>
          <p className="text-xs text-muted-foreground">
            편집 내용은 자동 저장돼요. 문서를 열어 검토 요청과 승인·반려를
            진행하세요.
          </p>
        </>
      )}
      {board.creating && (
        <CreateDepartmentDocument
          open
          onClose={() => board.setCreating(false)}
          onCreate={board.createDocument}
        />
      )}
    </section>
  );
}
