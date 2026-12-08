'use client';
import { managementClassNames } from "@/components/common/ManagementStyles";

import Image from 'next/image';
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { springEase, useEnter } from '@/lib/motion/use-enter';
import { ImagePlus, ZoomIn, ZoomOut } from 'lucide-react';
import { cva } from 'class-variance-authority';
import {
  Button,
  Dialog,
  DialogContent,
  DialogTitle,
  DialogDescription,
} from '@/components/ui';
import { cn } from '@/lib/utils';

// compact: 계정 설정처럼 폼이 좁은 화면에서 쓰는 작은 판
const upload = cva(
  'flex items-center border border-[#e8e5e7] bg-[linear-gradient(120deg,#faf7f8,#fff)] max-[401px]:flex-col',
  {
    variants: {
      density: {
        default:
          'gap-5 rounded-[18px] p-5 max-[501px]:items-start max-[501px]:gap-3.5 max-[501px]:p-4 max-[401px]:items-stretch max-[401px]:p-3.5',
        compact: 'gap-4 rounded-xl p-4 max-[681px]:items-start',
      },
    },
  },
);
const thumbnail = cva(
  'grid flex-none place-items-center overflow-hidden border-4 border-white bg-[#ede7eb] text-[#61515a] shadow-[0_4px_12px_#30202b0a] outline outline-[#e6e1e4]',
  {
    variants: {
      density: {
        default:
          'size-22 rounded-[22px] max-[501px]:size-16 max-[501px]:rounded-[18px]',
        compact: 'size-[68px] rounded-[18px] max-[681px]:size-13',
      },
    },
  },
);
export function SpaceAvatarPicker({
  value,
  onChange,
  fallback,
  title = '스페이스 이미지 자르기',
  label = '스페이스 이미지',
  description = '팀을 표현하는 이미지를 골라보세요.',
  density = 'default',
}: {
  density?: 'default' | 'compact';
  value: string;
  fallback?: ReactNode;
  title?: string;
  label?: string;
  description?: string;
  onChange: (value: string) => void;
}) {
  const [source, setSource] = useState('');
  const [zoom, setZoom] = useState(1);
  const [offset, setOffset] = useState({ x: 0, y: 0 });
  const [error, setError] = useState('');
  const canvas = useRef<HTMLCanvasElement>(null);
  const picture = useRef<HTMLImageElement | null>(null);
  const drag = useRef<{ x: number; y: number } | null>(null);
  function draw(
    img: HTMLImageElement,
    z: number,
    pos: { x: number; y: number },
  ) {
    const ctx = canvas.current?.getContext('2d');
    if (!ctx) return;
    const scale = Math.max(320 / img.width, 320 / img.height) * z;
    ctx.clearRect(0, 0, 320, 320);
    ctx.drawImage(
      img,
      (320 - img.width * scale) / 2 + pos.x,
      (320 - img.height * scale) / 2 + pos.y,
      img.width * scale,
      img.height * scale,
    );
  }
  useEffect(() => {
    if (!source) return;
    const img = new window.Image();
    img.onload = () => {
      picture.current = img;
      draw(img, 1, { x: 0, y: 0 });
    };
    img.src = source;
    return () => {
      picture.current = null;
    };
  }, [source]);
  function update(z: number, pos: { x: number; y: number }) {
    const img = picture.current;
    if (!img) return;
    const scale = Math.max(320 / img.width, 320 / img.height) * z;
    const x = Math.max(
      -(img.width * scale - 320) / 2,
      Math.min((img.width * scale - 320) / 2, pos.x),
    );
    const y = Math.max(
      -(img.height * scale - 320) / 2,
      Math.min((img.height * scale - 320) / 2, pos.y),
    );
    setZoom(z);
    setOffset({ x, y });
    draw(img, z, { x, y });
  }
  return (
    // spaceAvatarPicker: management.css·페이지 안내(usePageGuide)가 찾는 이름
    <div className={managementClassNames("spaceAvatarPicker")}>
      <div className={managementClassNames(upload({ density }))}>
        <div className={managementClassNames(thumbnail({ density }))}>
          {value ? (
            <AvatarImage src={value} alt={label} />
          ) : (
            fallback || <ImagePlus className={managementClassNames("text-muted-foreground")} />
          )}
        </div>
        <div className={managementClassNames("min-w-0 flex-1 max-[401px]:w-full")}>
          <strong className={managementClassNames("block text-[14px] text-[#27272a]")}>{label}</strong>
          <p className={managementClassNames("mt-[5px] text-caption leading-[1.6] text-muted-foreground")}>
            {description}
          </p>
          <div className={managementClassNames("mt-3 flex flex-wrap items-center gap-2")}>
            <label className={managementClassNames("inline-flex min-h-[34px] cursor-pointer items-center justify-center rounded-lg border border-[#d9cbd0] bg-white px-3 py-1.5 text-caption font-semibold text-primary focus-within:outline-2 focus-within:outline-offset-3 focus-within:outline-primary")}>
              {value ? '이미지 변경' : '이미지 업로드'}
              <input
                className={managementClassNames("sr-only")}
                type="file"
                accept="image/png,image/jpeg,image/webp"
                onChange={(e) => {
                  const file = e.target.files?.[0];
                  e.target.value = '';
                  if (!file) return;
                  if (
                    !['image/png', 'image/jpeg', 'image/webp'].includes(
                      file.type,
                    ) ||
                    file.size > 10 * 1024 * 1024
                  ) {
                    setError(
                      '10MB 이하의 PNG, JPG, WebP 이미지를 선택해 주세요.',
                    );
                    return;
                  }
                  const reader = new FileReader();
                  reader.onload = () => {
                    setSource(String(reader.result));
                    setZoom(1);
                    setOffset({ x: 0, y: 0 });
                    setError('');
                  };
                  reader.onerror = () => setError('이미지를 읽지 못했어요.');
                  reader.readAsDataURL(file);
                }}
              />
            </label>
            {value && (
              <Button
                variant="ghost"
                type="button"
                onClick={() => onChange('')}
              >
                삭제
              </Button>
            )}
          </div>
          <small
            className={managementClassNames(cn(
              'mt-2 block leading-[1.6] text-muted-foreground',
              density === 'compact' ? 'text-[11px]' : 'text-[10px]',
            ))}
          >
            PNG, JPG, WebP · 최대 10MB · 업로드 후 자르기
          </small>
        </div>
      </div>
      {error && <p role="alert">{error}</p>}
      <Dialog open={!!source} onOpenChange={(open) => !open && setSource('')}>
        <DialogContent
          className={managementClassNames("max-h-[90dvh] overflow-auto rounded-3xl border-[#e4e4e7] p-6 shadow-2xl sm:max-w-[420px]")}
          onPointerDownOutside={(e) => e.preventDefault()}
        >
          <DialogTitle>{title}</DialogTitle>
          <DialogDescription>
            이미지를 움직이고 확대해서 프레임에 맞춰 주세요.
          </DialogDescription>
          <canvas
            ref={canvas}
            width={320}
            height={320}
            aria-label="이미지 자르기 프레임"
            className={managementClassNames("mx-auto aspect-square w-full max-w-80 touch-none cursor-move rounded-2xl")}
            onPointerDown={(e) => {
              e.currentTarget.setPointerCapture(e.pointerId);
              drag.current = { x: e.clientX, y: e.clientY };
            }}
            onPointerMove={(e) => {
              if (!drag.current) return;
              const ratio = 320 / e.currentTarget.clientWidth;
              update(zoom, {
                x: offset.x + (e.clientX - drag.current.x) * ratio,
                y: offset.y + (e.clientY - drag.current.y) * ratio,
              });
              drag.current = { x: e.clientX, y: e.clientY };
            }}
            onPointerUp={() => {
              drag.current = null;
            }}
            onPointerCancel={() => {
              drag.current = null;
            }}
          />
          <label className={managementClassNames("flex items-center gap-3")}>
            <ZoomOut size={16} />
            <input
              aria-label="이미지 확대"
              type="range"
              min="1"
              max="3"
              step="0.01"
              value={zoom}
              onChange={(e) => update(Number(e.target.value), offset)}
              className={managementClassNames("w-full accent-[#7a1f2e]")}
            />
            <ZoomIn size={16} />
          </label>
          <div className={managementClassNames("grid grid-cols-2 gap-3")}>
            <label className={managementClassNames("text-xs")}>
              가로 위치
              <input
                aria-label="가로 위치"
                type="range"
                min="-320"
                max="320"
                value={offset.x}
                onChange={(e) =>
                  update(zoom, { ...offset, x: Number(e.target.value) })
                }
                className={managementClassNames("w-full accent-[#7a1f2e]")}
              />
            </label>
            <label className={managementClassNames("text-xs")}>
              세로 위치
              <input
                aria-label="세로 위치"
                type="range"
                min="-320"
                max="320"
                value={offset.y}
                onChange={(e) =>
                  update(zoom, { ...offset, y: Number(e.target.value) })
                }
                className={managementClassNames("w-full accent-[#7a1f2e]")}
              />
            </label>
          </div>
          <div className={managementClassNames("flex justify-end gap-2")}>
            <Button
              type="button"
              variant="outline"
              onClick={() => setSource('')}
            >
              취소
            </Button>
            <Button
              type="button"
              onClick={() => {
                if (!picture.current || !canvas.current) return;
                onChange(canvas.current.toDataURL('image/webp', 0.9));
                setSource('');
              }}
            >
              적용
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}

/** 고른 이미지가 살짝 튕기며 나타난다. */
function AvatarImage({ src, alt }: { src: string; alt: string }) {
  const image = useRef<HTMLImageElement>(null);
  useEnter(image, { scale: 0.97, duration: 0.35, ease: springEase });
  return (
    <Image
      ref={image}
      unoptimized
      width={320}
      height={320}
      src={src}
      alt={alt}
      className={managementClassNames("size-full object-cover")}
    />
  );
}
