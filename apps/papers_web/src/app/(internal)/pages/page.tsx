'use client';
import { managementClassNames } from "@/components/common/ManagementStyles";

import Link from 'next/link';

import { useState } from 'react';
import {
  pages,
  implemented,
  responsive,
  references,
  latestScreens,
} from './catalog';
import { captures } from './review';
import { DesignComparison } from './DesignComparison';

export default function Directory() {
  const [query, setQuery] = useState('');
  const [selected, setSelected] = useState<string | null>(null);
  const selectedPage = pages.find(([, , url]) => url === selected);
  return (
    <main className={managementClassNames("pb-pages-page-page")}>
      <header>
        <h1>페이지 현황</h1>
        <p>
          전체 {pages.length}개 · 화면 구현 {implemented.size}개 · MO·반응형
          확인 {responsive.size}개
        </p>
        <p>
          시안·화면 대조 {Object.keys(captures).length}개 · 각 행에서 원본과
          실제 화면을 비교할 수 있어요. 작업 화면 41개 항목의 PC·모바일 캡처를
          2026-12-02에 갱신했어요. 최신 수정 요청은 원본 시안보다 우선하며, 각
          캡처 날짜는 대조 창에서 확인할 수 있어요.
        </p>
        <p>
          12월 2일 후속: 메인·소개·요금제·가이드와 수정 화면 14개의 최신
          PC·모바일 캡처를 각 행에 추가했어요. 별도 시안 대조 캡처보다
          최신입니다.
        </p>
      </header>
      <input
        type="search"
        aria-label="페이지 검색"
        placeholder="페이지 이름 또는 URL 검색"
        value={query}
        onChange={(e) => setQuery(e.target.value)}
      />
      <table>
        <thead>
          <tr>
            {[
              '페이지 이름',
              'URL',
              '현재 상태',
              'MO·반응형',
              '디자인 시안',
            ].map((t) => (
              <th key={t}>{t}</th>
            ))}
          </tr>
        </thead>
        <tbody>
          {pages
            .filter((row) =>
              row.join(' ').toLowerCase().includes(query.trim().toLowerCase()),
            )
            .map(([group, name, url]) => (
              <tr key={url}>
                <td>
                  <small>{group}</small>
                  <b>{name}</b>
                </td>
                <td>
                  {implemented.has(url) ? <Link href={url}>{url}</Link> : url}
                </td>
                <td data-label="상태">
                  <span>{implemented.has(url) ? '화면 구현' : '예정'}</span>
                </td>
                <td data-label="MO·반응형">
                  <span>{responsive.has(url) ? '완료' : '예정'}</span>
                </td>
                <td data-label="시안">
                  {references[url] ? (
                    <div className={managementClassNames("directoryReference")}>
                      <a
                        href={
                          '/design-reference/' +
                          references[url] +
                          (references[url].endsWith('.png') ? '' : '.webp')
                        }
                        target="_blank"
                        rel="noreferrer"
                      >
                        원본 보기
                      </a>
                      {captures[references[url]] ? (
                        <button onClick={() => setSelected(url)}>
                          실제 화면과 비교
                        </button>
                      ) : (
                        <small>재대조 진행 중</small>
                      )}
                    </div>
                  ) : (
                    '별도 시안 없음'
                  )}
                  {latestScreens[url] && (
                    <div className={managementClassNames("directoryReference")}>
                      <a
                        href={
                          '/design-review/latest/' +
                          latestScreens[url] +
                          '-desktop.jpg'
                        }
                        target="_blank"
                        rel="noreferrer"
                      >
                        최신 PC
                      </a>
                      <a
                        href={
                          '/design-review/latest/' +
                          latestScreens[url] +
                          '-mobile.jpg'
                        }
                        target="_blank"
                        rel="noreferrer"
                      >
                        최신 모바일
                      </a>
                    </div>
                  )}
                </td>
              </tr>
            ))}
        </tbody>
      </table>
      {selectedPage && selected && captures[references[selected]] && (
        <DesignComparison
          key={selected}
          name={selectedPage[1]}
          reference={references[selected]}
          capture={captures[references[selected]]}
          onClose={() => setSelected(null)}
        />
      )}
    </main>
  );
}
