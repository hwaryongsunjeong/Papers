'use client';
import { pageLayouts } from '@/components/common/pageLayouts';
import { PageSkeleton } from '@/components/common/PageSkeleton';
import { ExecutiveReports } from '@/features/home/components/ExecutiveReports';
import { PageTitle } from '@/components/common/PageTitle';

import { Plus, Search } from 'lucide-react';
import { Button, Input, OptionSelect } from '@/components/ui';
import { BoardLane } from '@/features/board/components/BoardLane';
import { useDepartmentBoard } from '../hooks/useDepartmentBoard';
import { type DepartmentKey } from '../utils/identity';
import { kindLabels } from '../schemas/board';
import { DepartmentDocumentCard } from './DepartmentDocumentCard';
import { CreateDepartmentDocument } from './CreateDepartmentDocument';
export function DepartmentBoard({ department }: { department: DepartmentKey }) {
  const board = useDepartmentBoard(department);
  if (!board.ready) return <PageSkeleton variant="board" />;
  if (board.error)
    return (
      <div role="alert" className="p-6">
        <p>{board.error}</p>
        <Button onClick={board.retry}>다시 불러오기</Button>
      </div>
    );
  if (board.identity.role === 'ADMIN') return <ExecutiveReports />;
  if (!board.allowed) return <p role="status">홈으로 이동하고 있어요.</p>;
  return (
    <section
      data-workspace
      aria-labelledby="department-board-title"
      className={pageLayouts.board}
    >
      <header className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <PageTitle
            id="department-board-title"
            className="my-0 text-3xl font-bold tracking-tight"
          >
            칸반 보드
          </PageTitle>
          <p className="mt-2 text-sm text-muted-foreground">
            함께 쓰고, 검토하고, 확정한 문서를 한곳에서 확인하세요.
          </p>
        </div>
      </header>
      <div className="flex flex-wrap items-center gap-2">
        <label className="flex min-w-0 w-full flex-1 items-center gap-2 rounded-xl border-0 bg-muted/60 px-3 focus-within:ring-2 focus-within:ring-ring sm:max-w-[350px]">
          <Search size={16} className="text-muted-foreground" />
          <Input
            type="search"
            aria-label="문서 제목·작성자 검색"
            placeholder="제목·작성자 검색"
            value={board.query}
            onChange={(e) => board.setQuery(e.target.value)}
            className="h-10 border-0 bg-transparent px-0 shadow-none focus-visible:ring-0"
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
        {board.authenticated && (
          <Button
            variant={board.starredOnly ? 'default' : 'outline'}
            aria-pressed={board.starredOnly}
            onClick={() => board.setStarredOnly(!board.starredOnly)}
          >
            즐겨찾기만 보기
          </Button>
        )}
        <OptionSelect
          label="작성자"
          value={board.author}
          onChange={board.setAuthor}
          options={[
            { value: 'all', label: '모든 작성자' },
            ...board.authors.map((value) => ({ value, label: value })),
          ]}
        />
        {
          <Button
            className="ml-auto shrink-0"
            onClick={() => board.setCreating(true)}
          >
            <Plus size={16} />새 문서
          </Button>
        }
      </div>
      {
        <>
          <div
            className="min-h-[400px] flex-1 overflow-x-auto"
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
        </>
      }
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
