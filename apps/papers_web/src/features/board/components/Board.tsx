'use client';
import { Workspace } from '@/features/workspace/components/UI';
import { useBoard } from '../hooks/useBoard';
import { BoardFilters } from './BoardFilters';
import { BoardLane } from './BoardLane';
import { BoardCard } from './BoardCard';
import { ServerMoveDialog } from './ServerMoveDialog';
import { PreviewMoveDialog } from './PreviewMoveDialog';
export function Board({ space, base }: { space: string; base: string }) {
  const board = useBoard(space, base);
  return (
    <Workspace
      title="보드"
      space={space}
      className="flex h-[calc(100dvh-108px)] min-h-[440px] flex-col overflow-visible px-2 max-narrow:h-[calc(100dvh-112px)] [&>h1]:mt-4 [&>:not([data-board-scroll])]:shrink-0"
    >
      {board.showManagerNotice && (
        <p className="mb-4 shrink-0 text-sm text-muted-foreground">
          관리자는 구성원과 부서를 관리해요. 문서는 작성자·리뷰어·참조자에게만
          표시됩니다.
        </p>
      )}
      <BoardFilters
        value={board.filters}
        onChange={board.setFilter}
        preview={board.preview}
        types={board.types}
        authors={board.authors}
      />
      <div
        data-board-scroll
        className="min-h-0 flex-1 overflow-x-auto overflow-y-hidden pb-2"
      >
        {/* PageHelp uses this class as a guide target; styling is Tailwind only. */}
        <div
          className="boardLanes grid h-full min-w-[1060px] items-stretch gap-7 max-[1501px]:gap-[18px]"
          style={{ gridTemplateColumns: board.columns }}
          aria-label="문서 칸반"
        >
          {board.lanes.map((lane) => (
            <BoardLane
              key={lane.status}
              {...lane}
              count={lane.cards.length}
              highlighted={lane.allowed && board.over === lane.status}
              onCollapse={() => board.toggleCollapse(lane.status)}
              onSort={() => board.toggleSort(lane.status)}
              onDragOver={(e) => {
                if (lane.allowed) {
                  e.preventDefault();
                  e.dataTransfer.dropEffect = 'move';
                  board.setOver(lane.status);
                }
              }}
              onDrop={(e) => {
                e.preventDefault();
                board.drop(lane.status, lane.allowed);
              }}
              createHref={
                lane.status === '작성한 문서' && board.canCreate
                  ? base + '/docs/new/edit'
                  : undefined
              }
              empty={
                board.filters.query ? '검색 결과가 없어요' : '문서가 없어요'
              }
            >
              {lane.cards.map((doc) => (
                <BoardCard
                  key={doc.id}
                  doc={doc}
                  preview={board.preview}
                  dragging={board.drag === doc.id}
                  onMove={board.setMove}
                  onDragStart={(e) => {
                    board.startDrag(doc.id);
                    e.dataTransfer.setData('text/plain', doc.id);
                    e.dataTransfer.effectAllowed = 'move';
                  }}
                  onDragEnd={board.endDrag}
                  onNavigate={(e) => {
                    if (board.isDragging()) e.preventDefault();
                  }}
                />
              ))}
            </BoardLane>
          ))}
        </div>
      </div>
      {board.move &&
        (board.preview ? (
          <PreviewMoveDialog
            space={space}
            move={board.move}
            close={() => board.setMove(null)}
          />
        ) : (
          <ServerMoveDialog
            id={board.move.id}
            target={board.move.target}
            close={() => board.setMove(null)}
          />
        ))}
    </Workspace>
  );
}
