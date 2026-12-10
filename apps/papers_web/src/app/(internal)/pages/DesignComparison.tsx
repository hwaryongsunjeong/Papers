'use client';
import { managementClassNames } from '@/components/common/ManagementStyles';

/* eslint-disable @next/next/no-img-element -- The comparison must display the captured pixels directly without image optimization. */
import { useRef, useState } from 'react';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogTitle,
  Button,
} from '@/components/ui';
import type { Capture } from './review';

export function DesignComparison({
  name,
  reference,
  capture,
  onClose,
}: {
  name: string;
  reference: string;
  capture: Capture;
  onClose: () => void;
}) {
  const [mode, setMode] = useState<'side' | 'overlay'>('side');
  const [mobile, setMobile] = useState(false);
  const [opacity, setOpacity] = useState(50);
  const returnFocus = useRef(
    typeof document !== 'undefined' &&
      document.activeElement instanceof HTMLElement
      ? document.activeElement
      : null,
  );
  const actual = mobile ? capture.mobile : capture.desktop;
  return (
    <Dialog
      open
      onOpenChange={(open) => {
        if (!open) onClose();
      }}
    >
      <DialogContent
        className={managementClassNames('designCompareDialog')}
        onCloseAutoFocus={(event) => {
          event.preventDefault();
          returnFocus.current?.focus();
        }}
      >
        <DialogTitle>{name} · 시안 대조</DialogTitle>
        <DialogDescription>
          실제 화면 캡처 · {capture.capturedAt}. 원본은 1920px 시안이며 모바일은
          반응형 확인용입니다.
        </DialogDescription>
        <div className={managementClassNames('designCompareControls')}>
          <Button
            size="sm"
            variant={mobile ? 'outline' : 'default'}
            onClick={() => setMobile(false)}
          >
            PC 1920px
          </Button>
          <Button
            size="sm"
            variant={mobile ? 'default' : 'outline'}
            onClick={() => setMobile(true)}
          >
            MO 390px
          </Button>
          <Button
            size="sm"
            variant={mode === 'side' ? 'default' : 'outline'}
            onClick={() => setMode('side')}
          >
            나란히
          </Button>
          <Button
            size="sm"
            variant={mode === 'overlay' ? 'default' : 'outline'}
            disabled={mobile}
            onClick={() => setMode('overlay')}
          >
            겹쳐 보기
          </Button>
          {!mobile && mode === 'overlay' && (
            <label>
              실제 화면 {opacity}%
              <input
                type="range"
                min="0"
                max="100"
                value={opacity}
                onChange={(e) => setOpacity(Number(e.target.value))}
                aria-label="실제 화면 불투명도"
              />
            </label>
          )}
          <a href={capture.url} target="_blank" rel="noreferrer">
            실제 페이지 열기
          </a>
        </div>
        {capture.note && (
          <p className={managementClassNames('designCompareNote')}>
            {capture.note}
          </p>
        )}
        <div className={managementClassNames('designCompareScroll')}>
          {mode === 'overlay' && !mobile ? (
            <div
              className={managementClassNames('designCompareOverlay')}
              style={{
                aspectRatio: `1920 / ${Math.max(capture.height, capture.referenceHeight)}`,
              }}
            >
              <img
                src={
                  '/design-reference/' +
                  reference +
                  (reference.endsWith('.png') ? '' : '.webp')
                }
                alt="원본 시안"
              />
              <img
                src={actual}
                alt="실제 화면"
                style={{ opacity: opacity / 100 }}
              />
            </div>
          ) : (
            <div className={managementClassNames('designCompareColumns')}>
              <figure>
                <figcaption>원본 시안 · PC</figcaption>
                <img
                  src={
                    '/design-reference/' +
                    reference +
                    (reference.endsWith('.png') ? '' : '.webp')
                  }
                  alt={name + ' 원본 시안'}
                />
              </figure>
              <figure>
                <figcaption>실제 화면 · {mobile ? 'MO' : 'PC'}</figcaption>
                <img
                  src={actual}
                  className={managementClassNames(
                    mobile ? 'designCompareMobile' : '',
                  )}
                  alt={name + ' 실제 화면'}
                />
              </figure>
            </div>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}
