'use client';
import { useProduct } from '@/features/workspace/model/ProductProvider';
import { ServicePending } from '@/features/workspace/components/ServicePending';
import { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  ArrowDown,
  ArrowLeft,
  ArrowUp,
  ChevronDown,
  Search,
} from 'lucide-react';
import { useReadReports } from '@/features/reports/model/useReadReports';
import { ReportExportDialog } from '@/features/reports/components/ReportExportDialog';
import { Button } from '@/components/ui/button';
import { Pagination } from '@/components/ui/pagination';
import { OptionSelect } from '@/components/ui/option-select';
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs';
import {
  sampleName,
  sampleIds,
  sampleSpaces,
  reactions,
} from '@/features/home/model/sample';
import { AppFrame } from '@/features/home/components/AppFrame';
import { deliveredDocs, save } from '@/features/workspace/model/fixtures';
import { createDocument } from '@/features/documents/model/useDocument';
import {
  documentContent,
  legacyBlocks,
} from '@/features/editor/model/editorContent';
import {
  WeeklyTrend,
  SentimentBars,
  ReportTooltip,
} from '@/features/reports/components/ReportCharts';
import '@/styles/reports.css';

const weeks = [4, 3, 2, 1, 0, -1, -2, -3];
const aspects = [
  '최적화',
  '버그 · 안정성',
  '결제 · BM',
  '밸런스',
  '조작감',
  '그래픽 · 연출',
];
const negativeShares = [
  [44, 42, 35, 22, 13, 7],
  [30, 33, 24, 21, 15, 10],
  [30, 33, 24, 21, 15, 10],
  [28, 31, 26, 23, 16, 9],
  [27, 29, 25, 24, 17, 12],
  [26, 28, 23, 24, 18, 14],
  [28, 27, 24, 25, 19, 15],
  [30, 29, 26, 26, 20, 17],
];
const weekName = (week: number) =>
  (week > 0 ? '11월 ' + week : '10월 ' + (week + 4)) + '주';
const weekDate = (week: number) =>
  week > 0 ? '11/' + (week * 7 - 1) : '10/' + ((week + 4) * 7 + 2);
const signed = (value: number) => (value > 0 ? '+' : '') + value;

function PreviewReports({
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
    window.dispatchEvent(new Event('pb-storage'));
    router.push(base + '/docs/' + docId + '/edit');
  }
  const weekSelect = (
    value: number,
    change: (n: number) => void,
    other: number,
    label: string,
  ) => (
    <label className="reportWeekSelect">
      <span>{label}</span>
      <div>
        <select
          aria-label={label}
          value={value}
          onChange={(e) => change(Number(e.target.value))}
        >
          {weeks.map((w) => (
            <option key={w} value={w} disabled={w === other}>
              {weekName(w)} ({weekDate(w)})
            </option>
          ))}
        </select>
        <ChevronDown size={15} />
      </div>
    </label>
  );
  return (
    <AppFrame
      spaces={selected ? [selected] : []}
      base={base}
      sample={!!selected}
    >
      <div className={'pb-reports' + (!id ? ' reportListPage' : '')}>
        <nav className="reportBreadcrumb" aria-label="현재 경로">
          {id ? (
            <>
              <Link href={list}>전달받은 보고서</Link>
              <span> / {sampleName(space)}</span>
            </>
          ) : (
            '문서'
          )}
        </nav>
        <header className="reportPageHeading">
          <div>
            <h1>{title}</h1>
            <p>
              {compare
                ? '서로 다른 주차의 유저 반응을 나란히 비교해요.'
                : id
                  ? `${week === 1 ? '10/31' : '11/' + (week * 7 - 7)}–${weekDate(week)} 수집 · ${weekDate(week)}(금) 18:00 생성 · 스페이스 전원에게 전달 · 읽음 5/8`
                  : '팀이 공유한 문서와 유저 반응 보고서를 한곳에서 확인하세요.'}
            </p>
          </div>
          <div className="reportPageActions">
            {compare ? (
              <Link className="reportButton" href={list + '/' + returnWeek}>
                <ArrowLeft size={15} />
                보고서로 돌아가기
              </Link>
            ) : id ? (
              <>
                <Link
                  className="reportButton"
                  href={`${list}/compare?a=${week}&b=${week === 2 ? 1 : 2}&from=week${week}`}
                >
                  과거 주차 비교
                </Link>
                <Button
                  variant="outline"
                  onClick={() => {
                    setDialogOpen(true);
                  }}
                >
                  PDF 내보내기
                </Button>
                <Button onClick={quoteReport}>보고서에 인용</Button>
              </>
            ) : null}
          </div>
        </header>
        {quoteError && (
          <p role="alert">인용 문서를 저장하지 못했어요. 다시 시도해 주세요.</p>
        )}
        {!id ? (
          <>
            <div className="reportListFilters">
              <Tabs
                value={filter}
                onValueChange={(value) => {
                  setFilter(value);
                  setPage(1);
                }}
                className="reportFilterRoot"
              >
                <TabsList className="reportFilterTabs" aria-label="보고서 유형">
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
              <div className="ml-auto flex items-center gap-3">
                <Link className="reportButton" href={list + '/compare'}>
                  주차 비교
                </Link>
                <OptionSelect
                  label="스페이스 필터"
                  value={spaceFilter}
                  onChange={(value) => {
                    setSpaceFilter(value);
                    setPage(1);
                  }}
                  options={[
                    { value: 'all', label: '모든 스페이스' },
                    ...Array.from(
                      new Set(allRows.map((row) => row.spaceId)),
                    ).map((value) => ({ value, label: sampleName(value) })),
                  ]}
                />
                <div className="reportSearch">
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
              className="reportTableScroll"
              role="region"
              aria-label="전달받은 보고서 목록"
              tabIndex={0}
            >
              <table className="reportListTable">
                <colgroup>
                  <col className="reportDotCol" />
                  <col />
                  <col className="reportAuthorCol" />
                  <col className="reportDateCol" />
                  <col className="reportMetricCol" />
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
                              className="reportUnread"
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
                                className={
                                  scores[4 - row.week] - scores[5 - row.week] <
                                  0
                                    ? 'negativeDelta'
                                    : 'positiveDelta'
                                }
                              >
                                추천 {scores[4 - row.week]}%
                              </b>
                              <small
                                className={
                                  scores[4 - row.week] - scores[5 - row.week] <
                                  0
                                    ? 'negativeDelta'
                                    : 'positiveDelta'
                                }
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
              <p className="reportListNote">검색 결과가 없어요.</p>
            )}
            <Pagination
              page={activePage}
              pages={pageCount}
              onChange={setPage}
            />
          </>
        ) : compare ? (
          <>
            <div className="reportWeekBar">
              {weekSelect(a, A, b, '기준 주')}
              <span className="reportVersus">vs</span>
              {weekSelect(b, B, a, '비교 주')}
              <p>서로 다른 두 주차를 선택해 주세요.</p>
            </div>
            {a === b ? (
              <p role="status">서로 다른 두 주를 선택해 주세요.</p>
            ) : (
              <>
                <div className="reportComparison">
                  <section className="reportCard reportCompareMetrics">
                    <h2>핵심 지표</h2>
                    <table>
                      <thead>
                        <tr>
                          <th>지표</th>
                          <th>{weekName(a)}</th>
                          <th>{weekName(b)}</th>
                          <th>차이</th>
                        </tr>
                      </thead>
                      <tbody>
                        {[
                          ['추천 비율', scores[4 - a], scores[4 - b], '%'],
                          ['리뷰 수', counts[4 - a], counts[4 - b], '건'],
                          [
                            '추천',
                            recommendations[4 - a],
                            recommendations[4 - b],
                            '건',
                          ],
                          ['비추천', negatives[4 - a], negatives[4 - b], '건'],
                        ].map(([name, x, y, unit]) => {
                          const d = Number(x) - Number(y),
                            bad =
                              name === '비추천'
                                ? d > 0
                                : name === '추천 비율'
                                  ? d < 0
                                  : false;
                          return (
                            <tr key={name}>
                              <th>{name}</th>
                              <td>
                                {x}
                                {unit}
                              </td>
                              <td>
                                {y}
                                {unit}
                              </td>
                              <td
                                className={
                                  bad
                                    ? 'negativeDelta'
                                    : d
                                      ? 'positiveDelta'
                                      : ''
                                }
                              >
                                {d < 0 ? (
                                  <ArrowDown size={11} />
                                ) : d > 0 ? (
                                  <ArrowUp size={11} />
                                ) : null}
                                {signed(d)}
                                {unit === '%' ? '%p' : unit}
                              </td>
                            </tr>
                          );
                        })}
                        <tr>
                          <th>부정 1위 속성</th>
                          <td>
                            {
                              aspects[
                                negativeShares[4 - a].indexOf(
                                  Math.max(...negativeShares[4 - a]),
                                )
                              ]
                            }
                          </td>
                          <td>
                            {
                              aspects[
                                negativeShares[4 - b].indexOf(
                                  Math.max(...negativeShares[4 - b]),
                                )
                              ]
                            }
                          </td>
                          <td>—</td>
                        </tr>
                      </tbody>
                    </table>
                  </section>
                  <section className="reportCard reportCompareChart">
                    <div className="reportChartHeading">
                      <h2>속성별 부정 비율</h2>
                      <span className="reportLegend">
                        <i className="negative" />
                        {weekName(a)} <i className="neutral" />
                        {weekName(b)}
                      </span>
                    </div>
                    {aspects.map((label, i) => {
                      const d = compareDifferences[i].change;
                      return (
                        <div className="reportComparisonRow" key={label}>
                          <span>{label}</span>
                          <div>
                            {[a, b].map((w, j) => (
                              <div key={j}>
                                <i
                                  style={{
                                    width: negativeShares[4 - w][i] * 1.5 + '%',
                                    background: j ? '#d4d4d8' : '#e59170',
                                  }}
                                />
                                <small>{negativeShares[4 - w][i]}%</small>
                              </div>
                            ))}
                          </div>
                          <b
                            className={
                              d > 2
                                ? 'negativeDelta'
                                : d < 0
                                  ? 'positiveDelta'
                                  : ''
                            }
                          >
                            {d > 0 ? (
                              <ArrowUp size={12} />
                            ) : d < 0 ? (
                              <ArrowDown size={12} />
                            ) : null}
                            {signed(d)}%p
                          </b>
                        </div>
                      );
                    })}
                  </section>
                </div>
                <div className="reportComparisonSummary">
                  <div>
                    <span>가장 늘어난 불만</span>
                    <b>
                      {largestIncrease.change > 0
                        ? `${largestIncrease.label} ${signed(largestIncrease.change)}%p`
                        : '증가한 항목 없음'}
                    </b>
                  </div>
                  <div>
                    <span>변화가 크지 않은 속성</span>
                    <b>{unchanged || '해당 항목 없음'}</b>
                  </div>
                  <div>
                    <span>개선된 속성</span>
                    <b>
                      {biggestImprovement.change < 0
                        ? `${biggestImprovement.label} ${signed(biggestImprovement.change)}%p`
                        : '개선된 항목 없음'}
                    </b>
                  </div>
                </div>
              </>
            )}
          </>
        ) : (
          <>
            <div className="reportMetricGrid" data-print="주요 지표">
              {[
                {
                  label: '추천 비율',
                  value: scores[pos],
                  unit: '%',
                  note: `지난주 ${scores[pos + 1]}% → 이번 주 ${scores[pos]}%`,
                  badge: (delta < 0 ? '▼ ' : '▲ ') + Math.abs(delta) + '%p',
                  bad: delta < 0,
                },
                {
                  label: '이번 주 리뷰 수',
                  value: counts[pos],
                  unit: '건',
                  note: `추천 ${recommendations[pos]} · 비추천 ${negatives[pos]}`,
                  badge:
                    (reviewDelta < 0 ? '▼ ' : '▲ ') +
                    Math.abs(reviewDelta) +
                    '건',
                  bad: reviewDelta < 0,
                },
                {
                  label: '지난주 대비 비추천',
                  value: signed(negativeChange),
                  unit: '건',
                  note: '최적화 · 결제 언급이 대부분',
                  badge: `${negatives[pos + 1]} → ${negatives[pos]}`,
                  bad: negativeChange > 0,
                },
              ].map((metric) => (
                <article className="reportCard reportMetric" key={metric.label}>
                  <h2>{metric.label}</h2>
                  <div>
                    <strong>
                      {metric.value}
                      <small>{metric.unit}</small>
                    </strong>
                    <span
                      className={
                        metric.bad ? 'reportDelta bad' : 'reportDelta good'
                      }
                    >
                      {metric.badge}
                    </span>
                  </div>
                  <p>{metric.note}</p>
                </article>
              ))}
            </div>
            <div className="reportChartGrid">
              <section
                className="reportCard reportTrend"
                data-print="주간 추이"
              >
                <WeeklyTrend scores={scores} counts={counts} />
              </section>
              <section
                className="reportCard reportSentiment"
                data-print="속성별 반응"
              >
                <SentimentBars
                  negative={negativeShares[pos]}
                  previous={negativeShares[pos + 1]}
                />
              </section>
            </div>
            <div className="reportReviewGrid">
              <div className="reportReviewPair" data-print="대표 리뷰">
                <section className="reportCard reviewPositive">
                  <h2>대표 긍정 리뷰</h2>
                  <p>
                    “퍼즐 맞추는 손맛이 확실히 좋아졌어요. 겨울 이벤트 연출이
                    예뻐서 계속 하게 돼요.”
                  </p>
                  <small>플레이 42시간 · 도움이 돼요 128</small>
                  <div className="reportReviewTags">
                    <span>그래픽 · 연출</span>
                    <span>이벤트</span>
                  </div>
                </section>
                <section className="reportCard reviewNegative">
                  <h2>대표 부정 리뷰</h2>
                  <p>
                    “업데이트 뒤로 로딩이 너무 길어졌고 결제한 아이템도 늦게
                    들어와요. 이것만 고쳐지면 계속 할 텐데요.”
                  </p>
                  <small>플레이 18시간 · 도움이 돼요 96</small>
                  <div className="reportReviewTags">
                    <span>최적화</span>
                    <span>결제 · BM</span>
                  </div>
                </section>
              </div>
              <section
                className="reportCard reportRising"
                data-print="급상승 부정 속성"
              >
                <div className="reportChartHeading">
                  <h2>급상승 부정 속성</h2>
                  <small>지난주 → 이번 주 언급</small>
                </div>
                {[
                  ['로딩 시간', 14, 33],
                  ['결제 오류', 9, 22],
                  ['접속 끊김', 11, 19],
                ].map(([label, previous, next]) => (
                  <ReportTooltip
                    key={label}
                    label={`${label} · 지난주 ${previous}건 → 이번 주 ${next}건 · ${signed(Number(next) - Number(previous))}건`}
                  >
                    <div className="reportRisingRow" tabIndex={0}>
                      <span>{label}</span>
                      <div>
                        {[previous, next].map((value, i) => (
                          <i
                            key={i}
                            style={{
                              width: Number(value) * 2.6 + '%',
                              background: i ? '#e59170' : '#d4d4d8',
                            }}
                          />
                        ))}
                      </div>
                      <small>
                        {previous}→{next}건
                      </small>
                    </div>
                  </ReportTooltip>
                ))}
              </section>
            </div>
          </>
        )}
      </div>
      {id && !compare && (
        <ReportExportDialog
          key={week}
          space={space}
          week={week}
          scores={scores}
          counts={counts}
          negativeChange={negativeChange}
          dialogOpen={dialogOpen}
          setDialogOpen={setDialogOpen}
        />
      )}
    </AppFrame>
  );
}

export function Reports(props: React.ComponentProps<typeof PreviewReports>) {
  return useProduct() ? (
    <ServicePending title="유저 반응 보고서" space={props.space}>
      리뷰 수집·분석 서비스가 연결되면 실제 분석 결과를 확인할 수 있어요. 아직
      생성된 분석 보고서가 없어요.
    </ServicePending>
  ) : (
    <PreviewReports {...props} />
  );
}
