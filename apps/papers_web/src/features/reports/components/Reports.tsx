'use client';
import { PageTitle } from '@/components/common/PageTitle';

import { reportsClassNames } from '@/features/reports/components/reportsStyles';

import { useProduct } from '@/providers/ProductProvider';
import { ServicePending } from '@/features/workspace/components/ServicePending';

import Link from 'next/link';

import { ArrowLeft } from 'lucide-react';

import { ReportExportDialog } from '@/features/reports/components/ReportExportDialog';
import { Button } from '@/components/ui';
import { sampleName } from '@/features/home/__fixtures__/sample';
import { AppFrame } from '@/features/home/components/AppFrame';

import { weekDate } from '../utils/reportLabels';
import { usePreviewReports } from '../hooks/usePreviewReports';
import { ReportList } from './ReportList';
import { ReportComparison } from './ReportComparison';
import { ReportDetails } from './ReportDetails';
function PreviewReports(props: Parameters<typeof usePreviewReports>[0]) {
  const model = usePreviewReports(props);
  const {
    selected,
    scores,
    counts,
    list,
    compare,
    week,
    dialogOpen,
    setDialogOpen,
    quoteError,
    negativeChange,
    returnWeek,
    title,
    quoteReport,
    base,
    space,
    id,
  } = model;
  return (
    <AppFrame
      spaces={selected ? [selected] : []}
      base={base}
      sample={!!selected}
    >
      <div
        className={reportsClassNames(
          'reportsPage' + (!id ? ' reportListPage' : ''),
        )}
      >
        <nav
          className={reportsClassNames('reportBreadcrumb')}
          aria-label="현재 경로"
        >
          {id ? (
            <>
              <Link href={list}>전달받은 보고서</Link>
              <span> / {sampleName(space)}</span>
            </>
          ) : (
            '문서'
          )}
        </nav>
        <header className={reportsClassNames('reportPageHeading')}>
          <div>
            <PageTitle>{title}</PageTitle>
            <p>
              {compare
                ? '서로 다른 주차의 유저 반응을 나란히 비교해요.'
                : id
                  ? `${week === 1 ? '10/31' : '11/' + (week * 7 - 7)}–${weekDate(week)} 수집 · ${weekDate(week)}(금) 18:00 생성 · 부서 전원에게 전달 · 읽음 5/8`
                  : '팀이 공유한 문서와 유저 반응 보고서를 한곳에서 확인하세요.'}
            </p>
          </div>
          <div className={reportsClassNames('reportPageActions')}>
            {compare ? (
              <Link
                className={reportsClassNames('reportButton')}
                href={list + '/' + returnWeek}
              >
                <ArrowLeft size={15} />
                보고서로 돌아가기
              </Link>
            ) : id ? (
              <>
                <Link
                  className={reportsClassNames('reportButton')}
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
          <ReportList {...model} />
        ) : compare ? (
          <ReportComparison {...model} />
        ) : (
          <ReportDetails {...model} />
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
