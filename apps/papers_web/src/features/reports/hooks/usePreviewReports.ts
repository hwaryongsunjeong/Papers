'use client';

import { useState } from 'react';

import { useRouter } from 'next/navigation';

import { useReadReports } from '@/features/reports/hooks/useReadReports';

import {
  sampleName,
  sampleIds,
  sampleSpaces,
  reactions,
} from '@/features/home/__fixtures__/sample';

import {
  deliveredDocs,
  save,
} from '@/features/workspace/__fixtures__/fixtures';
import { createDocument } from '@/features/documents/__fixtures__/createDocument';
import {
  documentContent,
  legacyBlocks,
} from '@/features/editor/utils/editorContent';

import { weeks, aspects, negativeShares } from '../__fixtures__/reportData';
import { weekName, weekDate } from '../utils/reportLabels';
export function usePreviewReports({
  base,
  space,
  id,
  params,
}: {
  base: string;
  space: string;
  id?: string;
  params: Record<string, string>;
}) {
  const router = useRouter();
  const read = useReadReports(space, id && id !== 'compare' ? id : undefined);
  const reaction = reactions[sampleIds.indexOf(space)];
  const selected = sampleSpaces[sampleIds.indexOf(space)];
  const current = reaction?.score ?? 82;
  const scores = [
    current,
    current - (reaction?.change ?? -4),
    current + 5,
    current + 2,
    85,
    83,
    80,
    78,
  ];
  const counts = [
    space === 'demo'
      ? 312
      : Number((reaction?.reviews ?? '312').replaceAll(',', '')),
    284,
    301,
    276,
    289,
    256,
    264,
    238,
  ];
  const recommendations = counts.map((count, i) =>
    Math.round((count * scores[i]) / 100),
  );
  const negatives = counts.map((count, i) => count - recommendations[i]);
  const list = base + '/reports',
    compare = id === 'compare',
    week = Math.max(1, Math.min(4, Number(id?.replace('week', '')) || 4)),
    pos = 4 - week;
  const [a, A] = useState(
    weeks.includes(Number(params.a)) && params.a ? Number(params.a) : 4,
  );
  const [b, B] = useState(
    weeks.includes(Number(params.b)) && params.b ? Number(params.b) : 2,
  );
  const [filter, setFilter] = useState('전체'),
    [query, setQuery] = useState('');
  const [spaceFilter, setSpaceFilter] = useState('all');
  const [page, setPage] = useState(1);
  const pageSize = 10;
  const [dialogOpen, setDialogOpen] = useState(params.export === '1');
  const [quoteError, setQuoteError] = useState(false);
  const allRows = [4, 3, 2, 1].flatMap((w, i) => [
    {
      title: weekName(w) + ' 유저 반응 보고서',
      type: '유저 반응',
      date: weekDate(w) + ' 18:00',
      author: '자동 생성',
      url: list + '/week' + w,
      spaceId: space,
      week: w,
      unread: i < 2 && !read.includes('week' + w),
    },
    {
      ...deliveredDocs[i],
      type: '확정 문서',
      url:
        '/spaces/' +
        (space === 'demo' && (i === 1 || i === 3) ? 'block-puzzle' : space) +
        '/docs/' +
        encodeURIComponent(deliveredDocs[i].title),
      spaceId:
        space === 'demo' && (i === 1 || i === 3) ? 'block-puzzle' : space,
      week: 0,
      unread: i === 0 && !read.includes('docs/' + deliveredDocs[i].title),
    },
  ]);
  const unread = allRows.filter((row) => row.unread).length;
  const rows = allRows.filter(
    (row) =>
      (filter === '전체' ||
        filter === row.type ||
        (filter === '안 읽음' && row.unread)) &&
      row.title.includes(query) &&
      (spaceFilter === 'all' || row.spaceId === spaceFilter),
  );
  const pageCount = Math.max(1, Math.ceil(rows.length / pageSize));
  const activePage = Math.min(page, pageCount);
  const delta = scores[pos] - scores[pos + 1],
    reviewDelta = counts[pos] - counts[pos + 1],
    negativeChange = negatives[pos] - negatives[pos + 1];
  const compareDifferences = aspects.map((label, i) => ({
    label,
    change: negativeShares[4 - a][i] - negativeShares[4 - b][i],
  }));
  const largestIncrease = [...compareDifferences].sort(
    (x, y) => y.change - x.change,
  )[0];
  const biggestImprovement = [...compareDifferences].sort(
    (x, y) => x.change - y.change,
  )[0];
  const unchanged = compareDifferences
    .filter((item) => Math.abs(item.change) <= 2)
    .map((item) => item.label)
    .join(' · ');
  const returnWeek = /^week[1-4]$/.test(params.from ?? '')
    ? params.from
    : 'week' + (a > 0 ? a : 4);
  const title = compare
    ? '주차 비교'
    : id
      ? weekName(week) + ' 유저 반응 보고서'
      : '전달받은 보고서';
  function quoteReport() {
    const docId = crypto.randomUUID();
    const body = `${weekName(week)} 유저 반응 보고서 인용\n추천 비율 ${scores[pos]}%, 리뷰 ${counts[pos]}건 (추천 ${recommendations[pos]}건 · 비추천 ${negatives[pos]}건).\n\n출처: ${sampleName(space)} / ${weekName(week)} 유저 반응 보고서\n${window.location.origin + list + '/week' + week}`;
    const doc = {
      ...createDocument(space, docId),
      title: weekName(week) + ' 유저 반응 인용',
      ...documentContent(legacyBlocks(body)),
    };
    if (!save(space + '/docs/' + docId, doc)) {
      setQuoteError(true);
      return;
    }
    router.push(base + '/docs/' + docId + '/edit');
  }
  return {
    router,
    read,
    reaction,
    selected,
    current,
    scores,
    counts,
    recommendations,
    negatives,
    list,
    compare,
    week,
    pos,
    a,
    A,
    b,
    B,
    filter,
    setFilter,
    query,
    setQuery,
    spaceFilter,
    setSpaceFilter,
    page,
    setPage,
    pageSize,
    dialogOpen,
    setDialogOpen,
    quoteError,
    setQuoteError,
    allRows,
    unread,
    rows,
    pageCount,
    activePage,
    delta,
    reviewDelta,
    negativeChange,
    compareDifferences,
    largestIncrease,
    biggestImprovement,
    unchanged,
    returnWeek,
    title,
    quoteReport,
    base,
    space,
    id,
    params,
  };
}
export type ReportState = ReturnType<typeof usePreviewReports>;
