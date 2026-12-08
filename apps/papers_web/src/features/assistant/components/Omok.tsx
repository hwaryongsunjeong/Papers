'use client';
import { assistantClassNames } from "@/features/assistant/components/assistantStyles";

import { useProduct } from '@/features/workspace/model/ProductProvider';
import { ServicePending } from '@/features/workspace/components/ServicePending';
import { Button } from '@/components/ui';

import Link from 'next/link';

import { ArrowRight, ChevronLeft } from 'lucide-react';

import { Workspace } from '@/features/workspace/components/UI';

import { usePreviewOmokState } from '../hooks/usePreviewOmokState';
import { PreviewOmokOmokWorkspace } from './PreviewOmokOmokWorkspace';
import { PreviewOmokOmokChat } from './PreviewOmokOmokChat';
export function PreviewOmok(props: Parameters<typeof usePreviewOmokState>[0]) {
 const model = usePreviewOmokState(props);
 const { base, space, saved, last, busy, persist, startDocument } = model;
 return (
    <Workspace title="오목이" space={space}>
      <div className={assistantClassNames("omokHeader")}>
        <Link
          className={assistantClassNames("omokBack")}
          href={base + '/board'}
          aria-label="보드로 돌아가기"
        >
          <ChevronLeft size={18} />
        </Link>
        <div className={assistantClassNames("omokBreadcrumb")}>
          <span>보드</span>
          <span>/</span>
          <strong>오목이와 작성</strong>
        </div>
        <span className={assistantClassNames("omokDraftBadge")}>작성 중</span>
        <div className={assistantClassNames("omokHeaderActions")}>
          <small role="status">
            {busy
              ? '오목이가 작업하는 중'
              : saved
                ? '방금 저장됨'
                : '미리보기 준비됨'}
          </small>
          <Button
            variant="outline"
            disabled={last.result !== 'done'}
            onClick={persist}
          >
            저장
          </Button>
          <Button disabled={last.result !== 'done'} onClick={startDocument}>
            이 문서로 시작
            <ArrowRight size={15} />
          </Button>
        </div>
      </div>
      <div className={assistantClassNames("omokLayout")}>
        <PreviewOmokOmokWorkspace {...model} />
        <PreviewOmokOmokChat {...model} />
      </div>
    </Workspace>
  );
}

export function Omok(props: React.ComponentProps<typeof PreviewOmok>) {
  return useProduct() ? (
    <ServicePending title="오목이 AI 작성" space={props.space}>
      문서 생성 서비스가 연결되면 사용할 수 있어요. 지금은 템플릿을 골라 실제
      문서를 작성할 수 있어요.
    </ServicePending>
  ) : (
    <PreviewOmok {...props} />
  );
}
