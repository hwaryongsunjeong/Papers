'use client';
import { reportsClassNames } from "@/features/reports/components/reportsStyles";


import Link from 'next/link';

import { Search } from 'lucide-react';

import { Pagination, OptionSelect, Tabs, TabsList, TabsTrigger } from '@/components/ui';
import { sampleName } from '@/features/home/__fixtures__/sample';


import type { ReportState } from '../hooks/usePreviewReports';
export function ReportList(model: ReportState) {
 const { router, scores, list, b, filter, setFilter, query, setQuery, spaceFilter, setSpaceFilter, setPage, pageSize, allRows, unread, rows, pageCount, activePage } = model;
 return (
          <>
            <div className={reportsClassNames("reportListFilters")}>
              <Tabs
                value={filter}
                onValueChange={(value) => {
                  setFilter(value);
                  setPage(1);
                }}
                className={reportsClassNames("reportFilterRoot")}
              >
                <TabsList className={reportsClassNames("reportFilterTabs")} aria-label="보고서 유형">
                  {['전체', '안 읽음', '유저 반응', '확정 문서'].map(
                    (name, i) => (
                      <TabsTrigger
                        key={name}
                        value={name}
                        aria-label={name}
                        aria-controls={undefined}
                      >
                        {name} <span>{[8, unread, 4, 4][i]}</span>
                      </TabsTrigger>
                    ),
                  )}
                </TabsList>
              </Tabs>
              <div className={reportsClassNames("ml-auto flex items-center gap-3")}>
                <Link className={reportsClassNames("reportButton")} href={list + '/compare'}>
                  주차 비교
                </Link>
                <OptionSelect
                  surface="shell"
                  label="부서 필터"
                  value={spaceFilter}
                  onChange={(value) => {
                    setSpaceFilter(value);
                    setPage(1);
                  }}
                  options={[
                    { value: 'all', label: '모든 부서' },
                    ...Array.from(
                      new Set(allRows.map((row) => row.spaceId)),
                    ).map((value) => ({ value, label: sampleName(value) })),
                  ]}
                />
                <div className={reportsClassNames("reportSearch")}>
                  <Search size={15} aria-hidden />
                  <input
                    type="search"
                    aria-label="제목 검색"
                    placeholder="제목 검색"
                    value={query}
                    onChange={(e) => {
                      setQuery(e.target.value);
                      setPage(1);
                    }}
                  />
                </div>
              </div>
            </div>
            <div
              className={reportsClassNames("reportTableScroll")}
              role="region"
              aria-label="전달받은 보고서 목록"
              tabIndex={0}
            >
              <table className={reportsClassNames("reportListTable")}>
                <colgroup>
                  <col className={reportsClassNames("reportDotCol")} />
                  <col />
                  <col className={reportsClassNames("reportAuthorCol")} />
                  <col className={reportsClassNames("reportDateCol")} />
                  <col className={reportsClassNames("reportMetricCol")} />
                </colgroup>
                <thead>
                  <tr>
                    <th aria-label="읽음 상태" />
                    {['제목', '전달자', '전달 시각', '핵심 지표'].map(
                      (label) => (
                        <th key={label}>{label}</th>
                      ),
                    )}
                  </tr>
                </thead>
                <tbody>
                  {rows
                    .slice((activePage - 1) * pageSize, activePage * pageSize)
                    .map((row) => (
                      <tr
                        key={row.url}
                        data-unread={row.unread}
                        onClick={(e) => {
                          if (!(e.target as HTMLElement).closest('a'))
                            router.push(row.url);
                        }}
                      >
                        <td>
                          {row.unread && (
                            <span
                              className={reportsClassNames("reportUnread")}
                              aria-label="안 읽음"
                            />
                          )}
                        </td>
                        <td>
                          <Link href={row.url}>{row.title}</Link>
                        </td>
                        <td>{row.author}</td>
                        <td>{row.date}</td>
                        <td>
                          {row.week ? (
                            <>
                              <b
                                className={reportsClassNames(scores[4 - row.week] - scores[5 - row.week] <
                                  0
                                    ? 'negativeDelta'
                                    : 'positiveDelta')}
                              >
                                추천 {scores[4 - row.week]}%
                              </b>
                              <small
                                className={reportsClassNames(scores[4 - row.week] - scores[5 - row.week] <
                                  0
                                    ? 'negativeDelta'
                                    : 'positiveDelta')}
                              >
                                {scores[4 - row.week] - scores[5 - row.week] < 0
                                  ? '▼'
                                  : '▲'}{' '}
                                {Math.abs(
                                  scores[4 - row.week] - scores[5 - row.week],
                                )}
                                %p
                              </small>
                            </>
                          ) : (
                            '—'
                          )}
                        </td>
                      </tr>
                    ))}
                </tbody>
              </table>
            </div>
            {!rows.length && (
              <p className={reportsClassNames("reportListNote")}>검색 결과가 없어요.</p>
            )}
            <Pagination
              page={activePage}
              pages={pageCount}
              onChange={setPage}
            />
          </>

 );
}
