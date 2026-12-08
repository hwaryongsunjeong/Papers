'use client';
import { useEffect, useRef, useState } from 'react';
import {
  useProduct,
  statusLabel,
} from '@/features/workspace/model/ProductProvider';
import { useBoardDocuments } from '@/features/documents/hooks/useBoardDocuments';
import {
  canManageCompany,
  canWorkInSpace,
} from '@/features/company/utils/permissions';
import { boardReference } from '../__fixtures__/boardReference';
import {
  boardCard,
  filterBoardDocuments,
  lanes,
  nextDestinations,
  type Move,
  type BoardFiltersValue,
} from '../utils/board';

export function useBoard(space: string, base: string) {
  const product = useProduct();
  const previewDocs = useBoardDocuments(space);
  const docs = product
    ? (product.space?.docs ?? []).map((doc) => ({
        ...doc,
        status: statusLabel[doc.status],
        priority: undefined,
        reason: doc.currentReason ?? '',
        reviewer: product.members.find((m) => m.id === doc.reviewerId)?.name,
      }))
    : previewDocs;
  const dragged = useRef(false);
  const dragTimer = useRef<ReturnType<typeof setTimeout> | undefined>(
    undefined,
  );
  const [move, setMove] = useState<Move | null>(null);
  const [drag, setDrag] = useState('');
  const [over, setOver] = useState('');
  const [filters, setFilters] = useState<BoardFiltersValue>({
    query: '',
    priority: '전체',
    type: '전체',
    author: '전체',
    date: product ? '전체' : '이번 주',
  });
  const [today] = useState(() => new Date().setHours(0, 0, 0, 0));
  const [collapsed, setCollapsed] = useState<string[]>([]);
  const [laneSort, setLaneSort] = useState<Record<string, boolean>>({});
  const dragging = docs.find((d) => d.id === drag);
  // The cursor applies outside the card while dragging, and is always cleaned up.
  useEffect(() => {
    if (!drag) return;
    document.body.classList.add('cursor-grabbing!', '[&_*]:cursor-grabbing!');
    return () =>
      document.body.classList.remove(
        'cursor-grabbing!',
        '[&_*]:cursor-grabbing!',
      );
  }, [drag]);
  useEffect(() => () => clearTimeout(dragTimer.current), []);
  return {
    preview: !product,
    showManagerNotice: canManageCompany(product?.space),
    canCreate: !product || canWorkInSpace(product.space),
    move,
    setMove,
    drag,
    over,
    setOver,
    filters,
    setFilter: (key: keyof BoardFiltersValue, value: string) =>
      setFilters((current) => ({ ...current, [key]: value })),
    types: [
      '전체',
      ...new Set(docs.map((doc) => boardReference[doc.id]?.label || '문서')),
    ],
    authors: product
      ? ['전체', ...product.members.map((m) => m.name)]
      : ['전체', '이', '정', '김', '안'],
    columns: lanes
      .map(({ status }) =>
        collapsed.includes(status) ? '64px' : 'minmax(240px, 1fr)',
      )
      .join(' '),
    lanes: lanes.map((lane) => ({
      ...lane,
      collapsed: collapsed.includes(lane.status),
      sorted: !!laneSort[lane.status],
      allowed:
        !!dragging &&
        nextDestinations(dragging.id, dragging.status, product).includes(
          lane.status,
        ),
      cards: filterBoardDocuments(
        docs,
        lane.status,
        filters,
        product,
        today,
        !!laneSort[lane.status],
      ).map((doc) => boardCard(doc, base, product)),
    })),
    toggleCollapse: (status: string) =>
      setCollapsed((current) =>
        current.includes(status)
          ? current.filter((v) => v !== status)
          : [...current, status],
      ),
    toggleSort: (status: string) =>
      setLaneSort((current) => ({ ...current, [status]: !current[status] })),
    startDrag: (id: string) => {
      clearTimeout(dragTimer.current);
      dragged.current = true;
      setDrag(id);
    },
    endDrag: () => {
      dragTimer.current = setTimeout(() => {
        dragged.current = false;
      }, 200);
      setDrag('');
      setOver('');
    },
    drop: (status: string, allowed: boolean) => {
      if (allowed) setMove({ id: drag, target: status });
      setDrag('');
      setOver('');
    },
    isDragging: () => dragged.current,
  };
}
