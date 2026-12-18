'use client';
import { searchClassNames } from '@/features/search/components/searchStyles';

import {
  BarChart3,
  FileText,
  LayoutTemplate,
  Search as SearchIcon,
  UserRound,
  X,
} from 'lucide-react';

import Link from 'next/link';

import { Workspace } from '@/features/workspace/components/UI';
import { templateCatalog } from '@/features/workspace/__fixtures__/fixtures';

import { moveGroupFocus } from '@/features/search/utils/discoveryKeyboard';
import { highlight } from '@/features/search/components/SearchHighlight';
import { kinds } from '@/features/search/__fixtures__/discovery';
import type { PreviewSearchState } from '../hooks/usePreviewSearchState';
export function SearchResults(model: PreviewSearchState) {
  const {
    initial,
    router,
    input,
    q,
    setQ,
    selection,
    showRecent,
    setShowRecent,
    visibleSpaces,
    nameOfSpace,
    query,
    matches,
    found,
    recentMatches,
    changeFilter,
    submit,
  } = model;
  return (
    <Workspace title="통합 검색" className={searchClassNames('searchPage')}>
      <form
        className={searchClassNames('discoverySearchForm')}
        action="/search"
        onSubmit={(event) => {
          event.preventDefault();
          submit();
        }}
        onBlur={(event) => {
          if (!event.currentTarget.contains(event.relatedTarget))
            setShowRecent(false);
        }}
      >
        <SearchIcon size={20} />
        <input
          ref={input}
          autoFocus={!initial}
          type="search"
          name="q"
          aria-label="검색어"
          autoComplete="off"
          value={q}
          placeholder="문서, 템플릿, 보고서 검색"
          onChange={(e) => {
            setQ(e.target.value);
            setShowRecent(true);
          }}
          onFocus={() => setShowRecent(true)}
          onKeyDown={(e) => {
            if (e.key === 'Escape') {
              e.preventDefault();
              if (showRecent) setShowRecent(false);
              else router.push('/');
            }
            if (e.key === 'ArrowDown' && recentMatches.length) {
              e.preventDefault();
              document
                .querySelector<HTMLButtonElement>('.discoveryRecent button')
                ?.focus();
            }
          }}
        />
        <button
          aria-label="검색 닫기"
          className={searchClassNames('searchClose')}
          type="button"
          onClick={() => router.push('/')}
        >
          <span>Esc로 닫기</span>
          <X size={16} />
        </button>
        <button className={searchClassNames('searchSubmit')} type="submit">
          검색
        </button>
        {showRecent && recentMatches.length > 0 && (
          <div className={searchClassNames('discoveryRecent')}>
            <p>최근 검색</p>
            {recentMatches.map((term) => (
              <button
                type="button"
                key={term}
                onClick={() => {
                  setQ(term);
                  submit(term);
                }}
              >
                <SearchIcon size={14} />
                {term}
              </button>
            ))}
          </div>
        )}
      </form>
      <div className={searchClassNames('discoverySearchControls')}>
        <div
          className={searchClassNames('searchTabs')}
          role="group"
          aria-label="검색 유형"
          onKeyDown={moveGroupFocus}
        >
          {kinds.map((kind) => (
            <button
              type="button"
              aria-pressed={selection.tab === kind}
              key={kind}
              onClick={() => changeFilter({ tab: kind })}
            >
              {kind}{' '}
              <span>
                {
                  matches.filter((row) => kind === '전체' || row.kind === kind)
                    .length
                }
              </span>
            </button>
          ))}
        </div>
        <div className={searchClassNames('discoverySearchFilters')}>
          <select
            aria-label="부서 필터"
            value={selection.space}
            onChange={(e) => changeFilter({ space: e.target.value })}
          >
            <option value="">모든 부서</option>
            {visibleSpaces.map((id) => (
              <option value={id} key={id}>
                {nameOfSpace(id)}
              </option>
            ))}
          </select>
          <select
            aria-label="상태 필터"
            value={selection.status}
            onChange={(e) => changeFilter({ status: e.target.value })}
          >
            <option value="">상태</option>
            {['작성한 문서', '검토대기', '확정', '반려'].map((value) => (
              <option key={value}>{value}</option>
            ))}
          </select>
          <select
            aria-label="검색 결과 정렬"
            value={selection.sort}
            onChange={(e) => changeFilter({ sort: e.target.value })}
          >
            <option>최근 수정순</option>
            <option>이름순</option>
          </select>
        </div>
      </div>
      <section
        className={searchClassNames('discoveryResults')}
        aria-label={'검색 결과 ' + found.length + '개'}
      >
        {found.length ? (
          <ul>
            {found.map(
              ({ kind, title, url, spaceId, status, snippet, meta }) => {
                const Icon =
                  kind === '보고서'
                    ? BarChart3
                    : kind === '템플릿'
                      ? LayoutTemplate
                      : kind === '구성원'
                        ? UserRound
                        : FileText;
                return (
                  <li key={kind + ':' + url + ':' + title}>
                    <Link
                      className={searchClassNames('discoveryResult')}
                      href={url}
                    >
                      <span className={searchClassNames('discoveryItemIcon')}>
                        <Icon size={17} />
                      </span>
                      <div>
                        <h2>
                          {highlight(title, query)}
                          {kind === '템플릿' && ' 템플릿'}
                        </h2>
                        {snippet && <p>{highlight(snippet, query)}</p>}
                        <div
                          className={searchClassNames('discoveryResultMeta')}
                        >
                          <span>
                            {kind === '템플릿'
                              ? '템플릿'
                              : nameOfSpace(spaceId)}
                          </span>
                          <span className={searchClassNames('discoveryStatus')}>
                            {status ||
                              (kind === '보고서'
                                ? '유저 반응'
                                : kind === '템플릿'
                                  ? templateCatalog.find(
                                      (item) => item.name === title,
                                    )?.label || '내 템플릿'
                                  : kind)}
                          </span>
                          {meta && (
                            <>
                              <span>{meta.author}</span>
                              <span>
                                ·{' '}
                                <time dateTime={meta.iso}>{meta.display}</time>
                              </span>
                            </>
                          )}
                        </div>
                      </div>
                    </Link>
                  </li>
                );
              },
            )}
          </ul>
        ) : (
          <div className={searchClassNames('searchEmpty')}>
            <SearchIcon size={30} />
            <h2>
              {query ? `'${query}'에 맞는 결과가 없어요` : '검색 결과가 없어요'}
            </h2>
            <p>검색어의 철자를 확인하거나 다른 단어로 검색해 보세요.</p>
          </div>
        )}
      </section>
      <p className={searchClassNames('discoverySearchNote')}>
        내가 볼 수 있는 부서와 문서만 검색돼요.
      </p>
    </Workspace>
  );
}
