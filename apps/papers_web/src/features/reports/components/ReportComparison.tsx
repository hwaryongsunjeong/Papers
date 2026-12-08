'use client';
import { reportsClassNames } from "@/features/reports/components/reportsStyles";


import { ArrowDown, ArrowUp } from 'lucide-react';


import { aspects, negativeShares } from '../__fixtures__/reportData';
import { weekName, signed } from '../utils/reportLabels';
import { ReportWeekSelect } from './ReportWeekSelect';
import type { ReportState } from '../hooks/usePreviewReports';
export function ReportComparison(model: ReportState) {
 const { scores, counts, recommendations, negatives, a, A, b, B, compareDifferences, largestIncrease, biggestImprovement, unchanged } = model;
 return (
          <>
            <div className={reportsClassNames("reportWeekBar")}>
              <ReportWeekSelect value={a} change={A} other={b} label="기준 주" />
              <span className={reportsClassNames("reportVersus")}>vs</span>
              <ReportWeekSelect value={b} change={B} other={a} label="비교 주" />
              <p>서로 다른 두 주차를 선택해 주세요.</p>
            </div>
            {a === b ? (
              <p role="status">서로 다른 두 주를 선택해 주세요.</p>
            ) : (
              <>
                <div className={reportsClassNames("reportComparison")}>
                  <section className={reportsClassNames("reportCard reportCompareMetrics")}>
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
                                className={reportsClassNames(bad
                                    ? 'negativeDelta'
                                    : d
                                      ? 'positiveDelta'
                                      : '')}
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
                  <section className={reportsClassNames("reportCard reportCompareChart")}>
                    <div className={reportsClassNames("reportChartHeading")}>
                      <h2>속성별 부정 비율</h2>
                      <span className={reportsClassNames("reportLegend")}>
                        <i className={reportsClassNames("negative")} />
                        {weekName(a)} <i className={reportsClassNames("neutral")} />
                        {weekName(b)}
                      </span>
                    </div>
                    {aspects.map((label, i) => {
                      const d = compareDifferences[i].change;
                      return (
                        <div className={reportsClassNames("reportComparisonRow")} key={label}>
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
                            className={reportsClassNames(d > 2
                                ? 'negativeDelta'
                                : d < 0
                                  ? 'positiveDelta'
                                  : '')}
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
                <div className={reportsClassNames("reportComparisonSummary")}>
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

 );
}
