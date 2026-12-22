'use client';
import { pageLayouts } from '@/components/common/pageLayouts';
import { PageSkeleton } from '@/components/common/PageSkeleton';
import { ExecutiveReports } from '@/features/home/components/ExecutiveReports';
import { PageTitle } from '@/components/common/PageTitle';

import { useState } from 'react';
import { useStored } from '@/features/workspace/hooks/useStored';
import { DepartmentDocumentList } from './DepartmentDocumentList';
import { UploadDocumentDialog } from './UploadDocumentDialog';
import { Plus, Search, Columns3, List, Upload } from 'lucide-react';
import { Button, Input, OptionSelect } from '@/components/ui';
import { BoardLane } from '@/features/board/components/BoardLane';
import { useDepartmentBoard } from '../hooks/useDepartmentBoard';
import { type DepartmentKey } from '../utils/identity';
import { kindLabels } from '../schemas/board';
import { DepartmentDocumentCard } from './DepartmentDocumentCard';
import { CreateDepartmentDocument } from './CreateDepartmentDocument';
export function DepartmentBoard({ department }: { department: DepartmentKey }) {
  const board = useDepartmentBoard(department);
  const [view, setView] = useStored<'board' | 'list'>(
    'department-view',
    'board',
  );
  const [uploading, setUploading] = useState(false);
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
            부서 문서
          </PageTitle>
          <p className="mb-0 mt-2 text-sm text-muted-foreground">
            함께 쓰고, 검토하고, 확정한 문서를 한곳에서 확인하세요.
          </p>
        </div>
        <div
          role="group"
          aria-label="보기 방식"
          className="flex gap-1 rounded-xl bg-muted p-1"
        >
          {(
            [
              ['board', '칸반', Columns3],
              ['list', '목록', List],
            ] as const
          ).map(([mode, label, Icon]) => (
            <button
              key={mode}
              type="button"
              aria-pressed={view === mode}
              onClick={() => setView(mode)}
              className="flex cursor-pointer items-center gap-2 rounded-lg border-0 bg-transparent px-3 py-2 text-sm font-medium text-muted-foreground hover:text-foreground aria-pressed:bg-background aria-pressed:text-foreground aria-pressed:shadow-sm"
            >
              <Icon size={16} />
              {label}
            </button>
          ))}
        </div>
      </header>
      <div className="flex flex-wrap items-center gap-2">
        <label className="flex min-w-0 w-full sm:flex-1 items-center gap-2 rounded-xl border-0 bg-muted/60 px-3 focus-within:ring-2 focus-within:ring-ring sm:max-w-[350px]">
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
        <div className="ml-auto flex flex-wrap gap-2">
          <Button variant="outline" onClick={() => setUploading(true)}>
            <Upload size={16} />
            업로드
          </Button>
          <Button className="shrink-0" onClick={() => board.setCreating(true)}>
            <Plus size={16} />새 문서
          </Button>
        </div>
      </div>
      {uploading && (
        <UploadDocumentDialog
          onClose={() => setUploading(false)}
          onPreview={board.previewUploadReport}
          onSaveDraft={async (file, report) => {
            await board.createUploadReport(file, report);
            setUploading(false);
          }}
          onImport={async (file, text) => {
            await board.importDocument(file, text);
            setUploading(false);
          }}
        />
      )}
      {view === 'list' ? (
        <DepartmentDocumentList
          filters={JSON.stringify([
            board.query,
            board.kind,
            board.author,
            board.starredOnly,
          ])}
          documents={board.reports}
        />
      ) : (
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
