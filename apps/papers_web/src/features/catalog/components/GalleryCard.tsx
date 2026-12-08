import { marketingClassNames } from '@/features/marketing/components/marketingStyles';

import { catalogClassNames } from '@/features/catalog/components/catalogStyles';
import { FavoriteStar } from '@/components/common/FavoriteStar';

import {
  WorkspaceGalleryCardTile,
  WorkspacePreview,
  WorkspaceBlockLabels,
  WorkspaceBlockTasks,
  WorkspaceMiniTable,
  WorkspaceMiniColumns,
  WorkspaceMiniCode,
  WorkspaceSnippet,
} from '@/features/workspace/components/WorkspaceGallery';
import {
  WorkspaceCard,
  WorkspaceChip,
} from '@/features/workspace/components/WorkspacePrimitives';
import { TemplateThumbnail } from '@/features/catalog/components/TemplateThumbnail';
import type { TemplateContent } from '@/features/catalog/utils/customTemplates';
import {
  blockSamples,
  templateCatalog,
} from '@/features/workspace/__fixtures__/fixtures';
import { Button } from '@/components/ui';
import {
  Info,
  FileText,
  CircleCheck,
  Quote,
  TriangleAlert,
  Check,
  ChevronRight,
} from 'lucide-react';

const tones = [
  '#6e44e0',
  '#3f3f46',
  '#1f8a45',
  '#d63a3f',
  '#7a1f2e',
  '#2b6cb0',
  '#9a6700',
  '#d63a3f',
  '#6e44e0',
];
export function GalleryCard({
  id,
  content,
  name,
  template,
  index,
  choose,
  selected = false,
  starred = false,
  toggleStar,
  metadata,
}: {
  metadata?: { category: string; author: string };
  id?: string;
  content?: TemplateContent;
  name: string;
  template: boolean;
  index: number;
  choose: () => void;
  selected?: boolean;
  starred?: boolean;
  toggleStar?: () => void;
}) {
  const item = templateCatalog.find((item) => item.name === name);
  const tone = template
      ? (item?.color ?? tones[index % tones.length])
      : ['#3976a3', '#7354a3', '#38885a', '#b96836'][index] || '#52525b',
    Icon = [Info, FileText, CircleCheck, TriangleAlert][index % 4];
  return (
    <div className={catalogClassNames('galleryCardWrap')}>
      <WorkspaceGalleryCardTile>
        <WorkspaceCard>
          <button
            data-library-id={id ?? name}
            style={{ height: '100%', minHeight: 260, borderRadius: 12 }}
            className={marketingClassNames(catalogClassNames('card'))}
            onClick={choose}
            aria-pressed={selected}
          >
            <WorkspacePreview>
              <div className={catalogClassNames('preview')} aria-hidden>
                {content ? (
                  <TemplateThumbnail
                    content={content}
                    name={name}
                    tone={tone}
                  />
                ) : index === 4 ? (
                  <WorkspaceBlockLabels>
                    <div className={catalogClassNames('blockLabels')}>
                      {['진행 중', '검토대기', '완료', '반려'].map(
                        (label, i) => (
                          <span
                            key={label}
                            style={{
                              background: [
                                '#fff4d9',
                                '#eef1f4',
                                '#e9f6ea',
                                '#f7e5e5',
                              ][i],
                              color: [
                                '#9A6700',
                                '#4A5A6A',
                                '#1F8A45',
                                '#B45317',
                              ][i],
                            }}
                          >
                            {label}
                          </span>
                        ),
                      )}
                    </div>
                  </WorkspaceBlockLabels>
                ) : index === 5 ? (
                  <WorkspaceBlockTasks>
                    <div className={catalogClassNames('blockTasks')}>
                      {['점검 공지 초안', 'QA 2차 확인', '리뷰어에게 제출'].map(
                        (name, i) => (
                          <div key={name}>
                            <span
                              className={catalogClassNames(
                                i === 0 ? 'checked' : '',
                              )}
                            >
                              {i === 0 && <Check size={12} />}
                            </span>
                            <span
                              className={
                                i === 0
                                  ? 'line-through text-muted-foreground'
                                  : ''
                              }
                            >
                              {name}
                            </span>
                          </div>
                        ),
                      )}
                    </div>
                  </WorkspaceBlockTasks>
                ) : index === 6 ? (
                  <div className={catalogClassNames('miniDecision')}>
                    <span>결정</span>시즌 패스 가격은 현행 유지
                  </div>
                ) : index === 7 ? (
                  <WorkspaceMiniTable>
                    <table className={catalogClassNames('miniTable')}>
                      <thead>
                        <tr>
                          <th>항목</th>
                          <th>담당</th>
                          <th>상태</th>
                        </tr>
                      </thead>
                      <tbody>
                        <tr>
                          <td>이벤트 오픈</td>
                          <td>정하린</td>
                          <td>완료</td>
                        </tr>
                        <tr>
                          <td>로딩 개선</td>
                          <td>안지호</td>
                          <td>검토</td>
                        </tr>
                      </tbody>
                    </table>
                  </WorkspaceMiniTable>
                ) : index === 8 ? (
                  <WorkspaceMiniColumns>
                    <div className={catalogClassNames('miniColumns')}>
                      {[0, 1].map((n) => (
                        <div key={n}>
                          <i />
                          <i />
                          <i />
                        </div>
                      ))}
                    </div>
                  </WorkspaceMiniColumns>
                ) : index === 9 ? (
                  <div className={catalogClassNames('miniToggle')}>
                    <ChevronRight size={14} />
                    상세 로그 보기
                  </div>
                ) : index === 10 ? (
                  <div className={catalogClassNames('miniQuote')}>
                    <Quote size={14} />
                    {blockSamples[index]}
                  </div>
                ) : index === 11 ? (
                  <WorkspaceMiniCode>
                    <pre className={catalogClassNames('miniCode')}>
                      {'// 서버 점검 로그'}
                      <br />
                      status: ok
                    </pre>
                  </WorkspaceMiniCode>
                ) : (
                  <WorkspaceSnippet>
                    <div
                      className={catalogClassNames('snippet')}
                      style={{
                        color:
                          ['#2b5378', '#6e44e0', '#1f8a45', '#b45317'][index] ??
                          tone,
                        background:
                          ['#eaf3fb', '#f1ecfe', '#e8f7ec', '#fdf1ea'][index] ??
                          tone + '12',
                      }}
                    >
                      <Icon size={16} />
                      {blockSamples[index]}
                    </div>
                  </WorkspaceSnippet>
                )}
              </div>
            </WorkspacePreview>
            <footer>
              {template && (
                <WorkspaceChip>
                  <small
                    className={'chip'}
                    style={{
                      background: item?.background ?? tone + '14',
                      color: tone,
                    }}
                  >
                    {metadata?.category ?? item?.label ?? '내 템플릿'}
                  </small>
                </WorkspaceChip>
              )}
              <h3>{name}</h3>
              <small>
                {metadata ? (
                  metadata.author
                ) : (
                  <>
                    {template ? (item?.author ?? '이승열') : 'Papers'} · 사용{' '}
                    {template
                      ? (item?.uses ?? 0)
                      : ([24, 12, 6, 9, 31, 44, 15, 38, 17, 8, 6, 4][index] ??
                        0)}
                    회
                  </>
                )}
              </small>
            </footer>
          </button>
        </WorkspaceCard>
      </WorkspaceGalleryCardTile>
      {toggleStar && (
        <Button
          type="button"
          variant="ghost"
          size="icon"
          className={marketingClassNames(
            catalogClassNames('galleryStar ' + (starred ? 'isStarred' : '')),
          )}
          aria-label={name + ' 별표'}
          aria-pressed={starred}
          onClick={toggleStar}
        >
          <FavoriteStar active={starred} burst />
        </Button>
      )}
    </div>
  );
}
