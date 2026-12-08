
import { EditorSidebarContent } from '@/features/editor/components/EditorLayout';
import { EditorPriority, EditorPeopleField, EditorPeopleChips, EditorPersonChip, EditorAddPerson, EditorPersonPicker, EditorSelectAll, EditorPersonOptions } from '@/features/editor/components/EditorPeople';
import { EditorItemSearch, EditorTemplateFilters, EditorPanelHint, EditorTemplateGroups, EditorTemplateLabel, EditorTemplateRow, EditorTemplateIcon, EditorApplied, EditorBlockChoices, EditorBlockPreviewLink, EditorTemplatePreview, EditorHoverPreview, EditorPreviewSheet } from '@/features/editor/components/EditorLibrary';
import { WorkspaceActions } from '@/features/workspace/components/WorkspacePrimitives';
import { useState, type SyntheticEvent } from 'react';
import { createPortal } from 'react-dom';
import { blockContent } from '@/features/editor/model/editorContent';
import Link from 'next/link';
import {
  Search,
  Plus,
  X,
  Star,
  File,
  Info,
  FileText,
  CircleCheck,
  TriangleAlert,
  Tag,
  ListChecks,
  Diamond,
  Table2,
  Columns2,
  ChevronRight,
  Quote,
  Code,
  Check,
} from 'lucide-react';
import { Tabs } from '@/features/workspace/components/UI';
import { Button } from '@/components/ui';
import { WorkspaceDialog } from '@/features/workspace/components/WorkspaceDialog';
import { UserAvatar } from '@/components/common/UserAvatar';
import { useStored } from '@/features/workspace/model/useStored';
import {
  templateCatalog,
  templateId,
} from '@/features/catalog/model/templateCatalog';
import { blocks, blockSamples } from '@/features/workspace/model/fixtures';
import { TemplateThumbnail } from '@/features/catalog/components/TemplateThumbnail';
import {
  libraryContent,
  type CustomTemplate,
} from '@/features/catalog/model/customTemplates';
import type { Doc } from '@/features/documents/utils/document';
import {
  initialReviewMembers,
  type ReviewMember,
} from '@/features/documents/__fixtures__/reviewMembers';
const blockIcons = [
  Info,
  FileText,
  CircleCheck,
  TriangleAlert,
  Tag,
  ListChecks,
  Diamond,
  Table2,
  Columns2,
  ChevronRight,
  Quote,
  Code,
];

export function EditorSidebar({
  base,
  space,
  doc,
  update,
  custom,
  tab,
  setTab,
  applyTemplate,
  insertBlock,
}: {
  base: string;
  space: string;
  doc: Doc;
  update: (change: Partial<Doc>) => boolean;
  custom: CustomTemplate[];
  tab: string;
  setTab: (value: string) => void;
  applyTemplate: (id: string) => void;
  insertBlock: (name: string) => void;
  initialPreview?: string;
}) {
  const [members] = useStored<ReviewMember[]>(
    base + '/members',
    initialReviewMembers,
  );
  const [stars] = useStored<string[]>(
    space + 'templates',
    space === 'demo' ? ['weekly-report'] : [],
  );
  const starIds = stars.map(templateId);
  const [query, setQuery] = useState('');
  const [filter, setFilter] = useState('');
  const [preview, setPreview] = useState('');
  const [anchor, setAnchor] = useState({ left: 0, top: 0 });
  const showPreview = (id: string, event: SyntheticEvent<HTMLElement>) => {
    const rect = event.currentTarget.getBoundingClientRect();
    setAnchor({
      left: Math.max(8, rect.left - 324),
      top: Math.max(8, Math.min(rect.top, window.innerHeight - 340)),
    });
    setPreview(id);
  };
  const [personPicker, setPersonPicker] = useState<'reviewer' | 'cc' | null>(
    null,
  );
  const [personDraft, setPersonDraft] = useState<string[]>([]);
  const [personQuery, setPersonQuery] = useState('');
  const choices =
    personPicker === 'reviewer'
      ? members.filter((m) => m.role === '팀장')
      : members;
  const items = [
    ...templateCatalog.map((item) => ({ ...item, custom: false })),
    ...custom.map((item) => ({
      ...item,
      kind: '내 템플릿',
      label: '내 템플릿',
      uses: 0,
      author: '이승열',
      color: '#6E44E0',
      background: '#F1ECFE',
      usable: true,
      custom: true,
      previewSections:
        item.sections?.map((s) => s.heading).filter(Boolean) ?? [],
    })),
  ];
  const matchesFilter = (item: (typeof items)[number], value: string) =>
    value === 'My Templates'
      ? item.custom || (space === 'demo' && item.author === '이승열')
      : value === 'Popular'
        ? item.uses >= 20
        : value === '즐겨찾기'
          ? starIds.includes(item.id)
          : true;
  const filtered = items.filter(
    (item) =>
      [item.name, item.description, item.label]
        .join(' ')
        .toLocaleLowerCase()
        .includes(query.trim().toLocaleLowerCase()) &&
      matchesFilter(item, filter),
  );
  const groups = [...new Set(filtered.map((item) => item.label))];
  const selectedPreview = items.find(
    (item) => item.id === preview || item.name === preview,
  );
  const openPeople = (kind: 'reviewer' | 'cc') => {
    setPersonDraft(
      kind === 'reviewer' ? (doc.reviewer ? [doc.reviewer] : []) : [...doc.cc],
    );
    setPersonQuery('');
    setPersonPicker(kind);
  };
  return (
    <>
      <Tabs
        items={['문서 정보', '템플릿', '블록']}
        value={tab}
        onChange={(value) => {
          setTab(value);
          setQuery('');
          setPreview('');
        }}
      >
        <EditorSidebarContent><div className="writeSidebarContent" data-tab={tab}>
          {tab === '문서 정보' ? (
            <>
              <EditorPriority><fieldset className="writePriority">
                <legend>우선순위</legend>
                {['높음', '보통', '낮음'].map((rank, i) => (
                  <label key={rank}>
                    <input
                      type="radio"
                      name="priority"
                      checked={doc.priority === rank}
                      onChange={() => update({ priority: rank })}
                    />
                    <Diamond
                      size={11}
                      fill="currentColor"
                      style={{ color: ['#F04452', '#F5B301', '#24A875'][i] }}
                    />
                    {rank}
                  </label>
                ))}
              </fieldset></EditorPriority>
              {(['reviewer', 'cc'] as const).map((kind) => (
                <EditorPeopleField key={kind}><section className="writePeopleField" key={kind}>
                  <h3>
                    {kind === 'reviewer'
                      ? '리뷰어 · 팀장 1명'
                      : '참조자 · 댓글 가능'}
                  </h3>
                  <EditorPeopleChips><div className="writePeopleChips">
                    {(kind === 'reviewer'
                      ? doc.reviewer
                        ? [doc.reviewer]
                        : []
                      : doc.cc
                    ).map((name) => (
                      <EditorPersonChip key={name}><span className="writePersonChip" key={name}>
                        <UserAvatar name={name} size="group" />
                        {name}
                        <button
                          type="button"
                          aria-label={
                            name +
                            (kind === 'reviewer'
                              ? ' 리뷰어 제거'
                              : ' 참조자 제거')
                          }
                          onClick={() =>
                            update(
                              kind === 'reviewer'
                                ? { reviewer: '' }
                                : { cc: doc.cc.filter((n) => n !== name) },
                            )
                          }
                        >
                          <X size={12} />
                        </button>
                      </span></EditorPersonChip>
                    ))}
                    <EditorAddPerson><button
                      type="button"
                      className="writeAddPerson"
                      aria-label={
                        kind === 'reviewer' ? '리뷰어 추가' : '참조자 추가'
                      }
                      onClick={() => openPeople(kind)}
                    >
                      <Plus size={12} />
                      추가
                    </button></EditorAddPerson>
                  </div></EditorPeopleChips>
                </section></EditorPeopleField>
              ))}
            </>
          ) : (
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
          )}
        </div></EditorSidebarContent>
      </Tabs>
      {preview &&
        (selectedPreview || tab === '블록') &&
        createPortal(
          <EditorTemplatePreview><EditorHoverPreview><aside
            className="writeTemplatePreview writeHoverPreview"
            style={{ left: anchor.left, top: anchor.top }}
            aria-label={preview + ' 미리보기'}
          >
            <small>미리보기</small>
            <EditorPreviewSheet><div className="writePreviewSheet">
              <TemplateThumbnail
                name={selectedPreview?.name ?? preview}
                tone={selectedPreview?.color ?? '#7c2032'}
                content={
                  tab === '블록'
                    ? {
                        body: '',
                        sections: [
                          { heading: '', blocks: blockContent(preview) },
                        ],
                      }
                    : libraryContent(selectedPreview!.id, custom)
                }
              />
            </div></EditorPreviewSheet>
          </aside></EditorHoverPreview></EditorTemplatePreview>,
          document.body,
        )}
      <WorkspaceDialog
        open={personPicker !== null}
        onOpenChange={(open) => {
          if (!open) setPersonPicker(null);
        }}
        title={personPicker === 'reviewer' ? '리뷰어 선택' : '참조자 선택'}
      >
        <EditorPersonPicker><div className="writePersonPicker">
          <p>
            {personPicker === 'reviewer'
              ? '검토를 맡을 팀장 1명을 선택해 주세요.'
              : '이 문서를 함께 확인할 사람을 선택해 주세요.'}
          </p>
          <EditorItemSearch><label className="writeItemSearch">
            <Search size={15} />
            <input
              aria-label="사람 이름 검색"
              placeholder="이름으로 검색"
              value={personQuery}
              onChange={(e) => setPersonQuery(e.target.value)}
            />
          </label></EditorItemSearch>
          {personPicker === 'cc' && (
            <EditorSelectAll><button
              type="button"
              className="writeSelectAll"
              onClick={() => setPersonDraft(choices.map((m) => m.name))}
            >
              전체 추가
            </button></EditorSelectAll>
          )}
          <EditorPersonOptions><div
            className="writePersonOptions"
            role={personPicker === 'reviewer' ? 'radiogroup' : 'group'}
            aria-label={personPicker === 'reviewer' ? '리뷰어' : '참조자'}
          >
            {choices
              .filter((m) => m.name.includes(personQuery.trim()))
              .map((member) => (
                <label key={member.name}>
                  <input
                    type={personPicker === 'reviewer' ? 'radio' : 'checkbox'}
                    name="document-people"
                    checked={personDraft.includes(member.name)}
                    onChange={() =>
                      setPersonDraft(
                        personPicker === 'reviewer'
                          ? [member.name]
                          : personDraft.includes(member.name)
                            ? personDraft.filter((n) => n !== member.name)
                            : [...personDraft, member.name],
                      )
                    }
                  />
                  <UserAvatar name={member.name} />
                  <span>
                    <strong>{member.name}</strong>
                    <small>{member.role}</small>
                  </span>
                  {personDraft.includes(member.name) && <Check size={16} />}
                </label>
              ))}
            {!choices.some((m) => m.name.includes(personQuery.trim())) && (
              <p>검색된 사람이 없어요</p>
            )}
          </div></EditorPersonOptions>
          <WorkspaceActions><div className="actions">
            <Button variant="outline" onClick={() => setPersonPicker(null)}>
              취소
            </Button>
            <Button
              onClick={() => {
                update(
                  personPicker === 'reviewer'
                    ? { reviewer: personDraft[0] ?? '' }
                    : { cc: personDraft },
                );
                setPersonPicker(null);
              }}
            >
              확인
            </Button>
          </div></WorkspaceActions>
        </div></EditorPersonPicker>
      </WorkspaceDialog>
    </>
  );
}
