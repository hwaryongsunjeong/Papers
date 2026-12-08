'use client';
import { managementClassNames } from "@/components/common/ManagementStyles";

import Link from 'next/link';

import { ChevronRight } from 'lucide-react';

import { Switch } from '@/components/ui';

import type { AccountState } from '../hooks/useAccountState';
export function AccountAccountReportSettings(model: AccountState) {
 const { space, S, L, notices, language } = model;
 return (
<div className={managementClassNames("accountReportSettings")}>
                    <div className={managementClassNames("accountSwitches")}>
                      <label>
                        <span>
                          <b>보고서 자동 생성</b>
                          <small>
                            매주 금요일 18:00에 유저 반응 보고서를 만들어요.
                          </small>
                        </span>
                        <Switch
                          aria-label="보고서 자동 생성"
                          checked={notices[0]}
                          onCheckedChange={(checked) =>
                            S(notices.map((v, i) => (i === 0 ? checked : v)))
                          }
                        />
                      </label>
                    </div>
                    <fieldset
                      disabled={!notices[0]}
                      className={managementClassNames("accountReportChildren")}
                    >
                      <legend className={managementClassNames("sr-only")}>
                        보고서 자동화 세부 설정
                      </legend>
                      <b>리뷰 언어</b>
                      <div
                        className={managementClassNames("accountLanguage")}
                        role="radiogroup"
                        aria-label="리뷰 언어"
                      >
                        {['전체', '한국어', '영어'].map((value) => (
                          <label key={value}>
                            <input
                              type="radio"
                              name="language"
                              checked={language === value}
                              value={value}
                              onChange={() => L(value)}
                            />
                            {value}
                          </label>
                        ))}
                      </div>
                      <div className={managementClassNames("accountSwitches")}>
                        {['팀장에게 전달', '신규 구성원 열람'].map(
                          (label, i) => (
                            <label key={label}>
                              <span>{label}</span>
                              <Switch
                                aria-label={label}
                                disabled={!notices[0]}
                                checked={notices[i + 1]}
                                onCheckedChange={(checked) =>
                                  S(
                                    notices.map((v, j) =>
                                      j === i + 1 ? checked : v,
                                    ),
                                  )
                                }
                              />
                            </label>
                          ),
                        )}
                      </div>
                    </fieldset>
                    <h3>생성 이력</h3>
                    <div className={managementClassNames("accountReportHistory")}>
                      {[4, 3, 2].map((week) => (
                        <Link
                          key={week}
                          href={
                            '/spaces/' +
                            encodeURIComponent(space || 'demo') +
                            '/reports/week' +
                            week
                          }
                        >
                          <span>11월 {week}주 유저 반응 보고서</span>
                          <small>생성 완료</small>
                          <ChevronRight size={16} />
                        </Link>
                      ))}
                    </div>
                  </div>
 );
}
