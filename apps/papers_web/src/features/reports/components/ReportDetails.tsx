'use client';
import { reportsClassNames } from "@/features/reports/components/reportsStyles";


import { WeeklyTrend, SentimentBars, ReportTooltip } from '@/features/reports/components/ReportCharts';

import { negativeShares } from '../__fixtures__/reportData';
import { signed } from '../utils/reportLabels';

import type { ReportState } from '../hooks/usePreviewReports';
export function ReportDetails(model: ReportState) {
 const { scores, counts, recommendations, negatives, pos, delta, reviewDelta, negativeChange } = model;
 return (
          <>
            <div className={reportsClassNames("reportMetricGrid")} data-print="주요 지표">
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
                <article className={reportsClassNames("reportCard reportMetric")} key={metric.label}>
                  <h2>{metric.label}</h2>
                  <div>
                    <strong>
                      {metric.value}
                      <small>{metric.unit}</small>
                    </strong>
                    <span
                      className={reportsClassNames(metric.bad ? 'reportDelta bad' : 'reportDelta good')}
                    >
                      {metric.badge}
                    </span>
                  </div>
                  <p>{metric.note}</p>
                </article>
              ))}
            </div>
            <div className={reportsClassNames("reportChartGrid")}>
              <section
                className={reportsClassNames("reportCard reportTrend")}
                data-print="주간 추이"
              >
                <WeeklyTrend scores={scores} counts={counts} />
              </section>
              <section
                className={reportsClassNames("reportCard reportSentiment")}
                data-print="속성별 반응"
              >
                <SentimentBars
                  negative={negativeShares[pos]}
                  previous={negativeShares[pos + 1]}
                />
              </section>
            </div>
            <div className={reportsClassNames("reportReviewGrid")}>
              <div className={reportsClassNames("reportReviewPair")} data-print="대표 리뷰">
                <section className={reportsClassNames("reportCard reviewPositive")}>
                  <h2>대표 긍정 리뷰</h2>
                  <p>
                    “퍼즐 맞추는 손맛이 확실히 좋아졌어요. 겨울 이벤트 연출이
                    예뻐서 계속 하게 돼요.”
                  </p>
                  <small>플레이 42시간 · 도움이 돼요 128</small>
                  <div className={reportsClassNames("reportReviewTags")}>
                    <span>그래픽 · 연출</span>
                    <span>이벤트</span>
                  </div>
                </section>
                <section className={reportsClassNames("reportCard reviewNegative")}>
                  <h2>대표 부정 리뷰</h2>
                  <p>
                    “업데이트 뒤로 로딩이 너무 길어졌고 결제한 아이템도 늦게
                    들어와요. 이것만 고쳐지면 계속 할 텐데요.”
                  </p>
                  <small>플레이 18시간 · 도움이 돼요 96</small>
                  <div className={reportsClassNames("reportReviewTags")}>
                    <span>최적화</span>
                    <span>결제 · BM</span>
                  </div>
                </section>
              </div>
              <section
                className={reportsClassNames("reportCard reportRising")}
                data-print="급상승 부정 속성"
              >
                <div className={reportsClassNames("reportChartHeading")}>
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
                    <div className={reportsClassNames("reportRisingRow")} tabIndex={0}>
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
 );
}
