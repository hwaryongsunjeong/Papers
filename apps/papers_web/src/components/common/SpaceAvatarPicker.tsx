'use client';
import Image from 'next/image';
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { ImagePlus, ZoomIn, ZoomOut } from 'lucide-react';
import '@/styles/space-appearance.css';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogTitle,
  DialogDescription,
} from '@/components/ui/dialog';
export function SpaceAvatarPicker({
  value,
  onChange,
  fallback,
  title = '스페이스 이미지 자르기',
  label = '스페이스 이미지',
  description = '팀을 표현하는 이미지를 골라보세요.',
}: {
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
    <div className="spaceAvatarPicker">
      <div className="spaceAvatarUpload">
        <div className="spaceAvatarThumbnail">
          {value ? (
            <Image
              unoptimized
              width={320}
              height={320}
              src={value}
              alt={label}
              className="size-full object-cover"
            />
          ) : (
            fallback || <ImagePlus className="text-muted-foreground" />
          )}
        </div>
        <div className="spaceAvatarDetails">
          <strong>{label}</strong>
          <p>{description}</p>
          <div className="spaceAvatarActions">
            <label className="spaceAvatarUploadButton">
              {value ? '이미지 변경' : '이미지 업로드'}
              <input
                className="sr-only"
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
          <small>PNG, JPG, WebP · 최대 10MB · 업로드 후 자르기</small>
        </div>
      </div>
      {error && <p role="alert">{error}</p>}
      <Dialog open={!!source} onOpenChange={(open) => !open && setSource('')}>
        <DialogContent
          className="max-h-[90dvh] overflow-auto rounded-3xl border-[#e4e4e7] p-6 shadow-2xl sm:max-w-[420px]"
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
            className="mx-auto aspect-square w-full max-w-80 touch-none cursor-move rounded-2xl"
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
          <label className="flex items-center gap-3">
            <ZoomOut size={16} />
            <input
              aria-label="이미지 확대"
              type="range"
              min="1"
              max="3"
              step="0.01"
              value={zoom}
              onChange={(e) => update(Number(e.target.value), offset)}
              className="w-full accent-[#7a1f2e]"
            />
            <ZoomIn size={16} />
          </label>
          <div className="grid grid-cols-2 gap-3">
            <label className="text-xs">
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
                className="w-full accent-[#7a1f2e]"
              />
            </label>
            <label className="text-xs">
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
                className="w-full accent-[#7a1f2e]"
              />
            </label>
          </div>
          <div className="flex justify-end gap-2">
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
