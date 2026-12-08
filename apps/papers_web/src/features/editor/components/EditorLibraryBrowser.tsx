'use client';

import { EditorItemSearch, EditorTemplateFilters, EditorPanelHint, EditorTemplateGroups, EditorTemplateLabel, EditorTemplateRow, EditorTemplateIcon, EditorApplied, EditorBlockChoices, EditorBlockPreviewLink } from '@/features/editor/components/EditorLibrary';

import Link from 'next/link';
import { Search, Star, File, FileText } from 'lucide-react';

import { blocks, blockSamples } from '@/features/workspace/__fixtures__/fixtures';

import { blockIcons } from '@/features/editor/utils/EditorSidebarSupport';
import type { EditorSidebarState } from '../hooks/useEditorSidebarState';
export function EditorLibraryBrowser(model: EditorSidebarState) {
 const { base, doc, tab, applyTemplate, insertBlock, starIds, query, setQuery, filter, setFilter, setPreview, showPreview, items, matchesFilter, filtered, groups } = model;
 return (
<>
              <EditorItemSearch><label className="writeItemSearch">
                <Search size={15} />
                <input
                  value={query}
                  onChange={(e) => {
                    setQuery(e.target.value);
                    setPreview('');
                  }}
                  aria-label={tab === '템플릿' ? '템플릿 검색' : '블록 검색'}
                  placeholder={tab === '템플릿' ? '템플릿 검색' : '블록 검색'}
                />
              </label></EditorItemSearch>
              {tab === '템플릿' ? (
                <>
                  <EditorTemplateFilters><div
                    className="writeTemplateFilters"
                    role="group"
                    aria-label="템플릿 필터"
                  >
                    {['My Templates', '즐겨찾기'].map((value) => (
                      <button
                        type="button"
                        key={value}
                        aria-pressed={filter === value}
                        onClick={() => {
                          setFilter(filter === value ? '' : value);
                          setPreview('');
                        }}
                        onKeyDown={(e) => {
                          if (!['ArrowLeft', 'ArrowRight'].includes(e.key))
                            return;
                          e.preventDefault();
                          const buttons = Array.from(
                            e.currentTarget.parentElement!.querySelectorAll(
                              'button',
                            ),
                          );
                          buttons[
                            (buttons.indexOf(e.currentTarget) +
                              (e.key === 'ArrowRight' ? 1 : -1) +
                              buttons.length) %
                              buttons.length
                          ].focus();
                        }}
                      >
                        {value === '즐겨찾기' && (
                          <Star size={12} fill="#F5B301" color="#F5B301" />
                        )}
                        {value}
                        <span>
                          {
                            items.filter((item) => matchesFilter(item, value))
                              .length
                          }
                        </span>
                      </button>
                    ))}
                  </div></EditorTemplateFilters>
                  <EditorPanelHint><p className="writePanelHint">
                    <strong>{filtered.length}</strong>개의 템플릿을 라벨
                    기준으로 보여주고 있어요.
                  </p></EditorPanelHint>
                  <EditorTemplateGroups><div
                    className="writeTemplateGroups"
                    onScroll={() => setPreview('')}
                  >
                    {groups.map((group) => {
                      const entries = filtered.filter(
                        (item) => item.label === group,
                      );
                      return (
                        <section key={group}>
                          <h3>
                            <EditorTemplateLabel><span
                              className="writeTemplateLabel"
                              style={{
                                color: entries[0].color,
                                background: entries[0].background,
                              }}
                            >
                              {group}
                            </span></EditorTemplateLabel>
                            <small>{entries.length}</small>
                          </h3>
                          {entries.map((item) => (
                            <EditorTemplateRow key={item.id}><button
                              type="button"
                              key={item.id}
                              className="writeTemplateRow"
                              disabled={item.usable === false}
                              title={
                                item.usable === false
                                  ? '매주 금요일에 자동으로 만들어져요'
                                  : undefined
                              }
                              onMouseEnter={(e) => showPreview(item.id, e)}
                              onMouseLeave={() => setPreview('')}
                              onFocus={(e) => showPreview(item.id, e)}
                              onBlur={() => setPreview('')}
                              onClick={() => {
                                setPreview('');
                                applyTemplate(item.id);
                              }}
                            >
                              <EditorTemplateIcon><span
                                className="writeTemplateIcon"
                                style={{
                                  color: item.color,
                                  background: item.background,
                                }}
                              >
                                <File size={17} />
                              </span></EditorTemplateIcon>
                              <span>
                                <strong>{item.name}</strong>
                                <small>{item.description}</small>
                              </span>
                              {doc.templateId === item.id ? (
                                <EditorApplied><span className="writeApplied">적용됨</span></EditorApplied>
                              ) : starIds.includes(item.id) ? (
                                <Star
                                  size={14}
                                  fill="#F5B301"
                                  color="#F5B301"
                                />
                              ) : null}
                            </button></EditorTemplateRow>
                          ))}
                        </section>
                      );
                    })}
                    {!filtered.length && (
                      <EditorPanelHint><p className="writePanelHint">맞는 템플릿이 없어요</p></EditorPanelHint>
                    )}
                  </div></EditorTemplateGroups>
                </>
              ) : (
                <>
                  <EditorPanelHint><p className="writePanelHint">
                    누르면 커서가 있는 곳에 블록이 들어가요.
                  </p></EditorPanelHint>
                  <EditorBlockChoices><div
                    className="writeBlockChoices"
                    onScroll={() => setPreview('')}
                  >
                    {blocks
                      .filter((name) =>
                        [name, blockSamples[blocks.indexOf(name)]]
                          .join(' ')
                          .toLocaleLowerCase()
                          .includes(query.trim().toLocaleLowerCase()),
                      )
                      .map((name) => {
                        const Icon =
                          blockIcons[blocks.indexOf(name)] ?? FileText;
                        return (
                          <button
                            type="button"
                            key={name}
                            onMouseEnter={(e) => showPreview(name, e)}
                            onMouseLeave={() => setPreview('')}
                            onFocus={(e) => showPreview(name, e)}
                            onBlur={() => setPreview('')}
                            onMouseDown={(e) => e.preventDefault()}
                            onClick={() => insertBlock(name)}
                          >
                            <Icon size={15} />
                            {name}
                          </button>
                        );
                      })}
                  </div></EditorBlockChoices>
                  {!blocks.some((name) =>
                    [name, blockSamples[blocks.indexOf(name)]]
                      .join(' ')
                      .toLocaleLowerCase()
                      .includes(query.trim().toLocaleLowerCase()),
                  ) && <EditorPanelHint><p className="writePanelHint">맞는 블록이 없어요</p></EditorPanelHint>}
                  <EditorBlockPreviewLink><Link
                    className="writeBlockPreviewLink"
                    href={base + '/blocks'}
                    target="_blank"
                    rel="noreferrer"
                  >
                    블록 페이지에서 미리보기
                  </Link></EditorBlockPreviewLink>
                </>
              )}
            </>
 );
}
