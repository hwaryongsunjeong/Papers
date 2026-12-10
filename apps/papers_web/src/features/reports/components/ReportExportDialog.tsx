'use client';
import { reportsClassNames } from '@/features/reports/components/reportsStyles';

import { useEffect, useRef, useState } from 'react';
import { LoaderCircle } from 'lucide-react';
import { WorkspaceDialog } from '@/features/workspace/components/WorkspaceDialog';
import { Button, Checkbox } from '@/components/ui';
import { sampleName } from '@/features/home/__fixtures__/sample';
import { downloadReport } from '@/features/reports/utils/reportPdf';
const exportSections = [
  ['주요 지표', '핵심 지표 3개'],
  ['주간 추이', '추천 · 비추천 추이'],
  ['속성별 반응', '속성별 감성 분포'],
  ['대표 리뷰', '대표 긍정 · 부정 리뷰'],
  ['급상승 부정 속성', '급상승 부정 속성'],
];

const weekName = (week: number) => '11월 ' + week + '주';
const signed = (value: number) => (value > 0 ? '+' : '') + value;
export function ReportExportDialog({
  space,
  week,
  scores,
  counts,
  negativeChange,
  dialogOpen,
  setDialogOpen,
}: {
  space: string;
  week: number;
  scores: number[];
  counts: number[];
  negativeChange: number;
  dialogOpen: boolean;
  setDialogOpen: (open: boolean) => void;
}) {
  const pos = 4 - week;
  const pending = useRef<AbortController | null>(null);
  useEffect(() => () => pending.current?.abort(), []);
  const [exportState, setExportState] = useState<'idle' | 'busy' | 'error'>(
    'idle',
  );
  const [include, setInclude] = useState(
    exportSections.slice(0, 4).map(([key]) => key),
  );
  const [orientation, setOrientation] = useState('세로');
  const [filename, setFilename] = useState(
    `${sampleName(space)}_유저반응보고서_${weekName(week).replaceAll(' ', '')}.pdf`,
  );
  function close() {
    pending.current?.abort();
    setExportState('idle');
    setDialogOpen(false);
  }

  return (
    <WorkspaceDialog
      title="PDF로 내보내기"
      open={dialogOpen}
      onOpenChange={(open) => {
        if (open) setDialogOpen(true);
        else close();
      }}
      className={reportsClassNames('reportExportDialog sm:max-w-[860px]')}
    >
      <p className={reportsClassNames('reportExportSubtitle')}>
        {weekName(week)} 유저 반응 보고서
      </p>
      <div className={reportsClassNames('reportExportGrid')}>
        <div className={reportsClassNames('reportExportOptions')}>
          <h3>포함할 항목</h3>
          {exportSections.map(([key, label]) => (
            <label
              className={reportsClassNames('reportExportOption')}
              key={key}
            >
              <Checkbox
                aria-label={label}
                checked={include.includes(key)}
                disabled={exportState === 'busy'}
                onCheckedChange={(checked) =>
                  setInclude(
                    checked === true
                      ? [...include, key]
                      : include.filter((item) => item !== key),
                  )
                }
              />
              <span>
                {label}
                {key === '대표 리뷰' && (
                  <small>리뷰 작성자 이름은 포함되지 않아요</small>
                )}
              </span>
            </label>
          ))}
          <fieldset className={reportsClassNames('reportOrientation')}>
            <legend>용지 방향</legend>
            <div>
              {['세로', '가로'].map((value) => (
                <label key={value}>
                  <input
                    type="radio"
                    name="report-orientation"
                    value={value}
                    checked={orientation === value}
                    disabled={exportState === 'busy'}
                    onChange={() => setOrientation(value)}
                  />
                  <span>A4 {value}</span>
                </label>
              ))}
            </div>
          </fieldset>
          <label className={reportsClassNames('reportFilename')}>
            파일 이름
            <input
              value={filename}
              onChange={(e) => setFilename(e.target.value)}
              disabled={exportState === 'busy'}
            />
          </label>
        </div>
        <aside
          className={reportsClassNames('reportPreview')}
          aria-label="선택한 섹션 미리보기"
        >
          <div
            className={reportsClassNames(
              'reportPaper ' + (orientation === '가로' ? 'landscape' : ''),
            )}
          >
            <i className={reportsClassNames('previewTitle')} />
            <i className={reportsClassNames('previewSubtitle')} />
            {include.includes('주요 지표') && (
              <div
                className={reportsClassNames('previewMetrics')}
                aria-label={`추천 ${scores[pos]}%, 리뷰 ${counts[pos]}건, 지난주 대비 비추천 ${signed(negativeChange)}건`}
              >
                <i />
                <i />
                <i />
              </div>
            )}
            {include.includes('주간 추이') && (
              <div
                className={reportsClassNames('previewBars')}
                aria-label="주간 추이 차트"
              >
                {scores
                  .slice(0, 5)
                  .reverse()
                  .map((score, i) => (
                    <i key={i} style={{ height: (score - 65) * 3 + '%' }} />
                  ))}
              </div>
            )}
            {include
              .filter(
                (section) => section !== '주요 지표' && section !== '주간 추이',
              )
              .map((section) => (
                <div
                  className={reportsClassNames('previewSection')}
                  key={section}
                >
                  <span className={'sr-only'}>{section}</span>
                </div>
              ))}
          </div>
        </aside>
      </div>
      <footer className={reportsClassNames('reportExportFooter')}>
        <div aria-live="polite">
          {exportState === 'error' && (
            <p role="alert">PDF를 생성하지 못했어요. 다시 시도해 주세요.</p>
          )}
        </div>
        <Button variant="outline" onClick={close}>
          취소
        </Button>
        <Button
          disabled={
            !include.length || !filename.trim() || exportState === 'busy'
          }
          onClick={async () => {
            const controller = new AbortController();
            pending.current = controller;
            setExportState('busy');
            try {
              const sections = Array.from(
                document.querySelectorAll<HTMLElement>(
                  '.reportsPage [data-print]',
                ),
              ).filter((section) =>
                include.includes(section.dataset.print || ''),
              );
              await downloadReport(
                sampleName(space) + ' ' + weekName(week) + ' 보고서',
                orientation === '가로',
                sections,
                filename,
                controller.signal,
              );
              setExportState('idle');
              setDialogOpen(false);
            } catch {
              if (!controller.signal.aborted) setExportState('error');
            } finally {
              if (pending.current === controller) pending.current = null;
            }
          }}
        >
          {exportState === 'busy' ? (
            <>
              <LoaderCircle className={'animate-spin'} size={15} />
              생성 중…
            </>
          ) : exportState === 'error' ? (
            '다시 시도'
          ) : (
            'PDF 저장'
          )}
        </Button>
      </footer>
    </WorkspaceDialog>
  );
}
