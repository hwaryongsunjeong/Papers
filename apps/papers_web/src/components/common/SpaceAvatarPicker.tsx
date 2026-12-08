'use client';
import { managementClassNames } from "@/components/common/ManagementStyles";

import Image from 'next/image';
import { useRef, useState, type ReactNode } from 'react';
import { springEase, useEnter } from '@/lib/motion/use-enter';
import { ImagePlus } from 'lucide-react';
import { cva } from 'class-variance-authority';
import { Button } from '@/components/ui';
import { ImageCropDialog } from './ImageCropDialog';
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
  const [error, setError] = useState('');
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
            fallback || <ImagePlus className={"text-muted-foreground"} />
          )}
        </div>
        <div className={"min-w-0 flex-1 max-[401px]:w-full"}>
          <strong className={"block text-[14px] text-[#27272a]"}>{label}</strong>
          <p className={"mt-[5px] text-caption leading-[1.6] text-muted-foreground"}>
            {description}
          </p>
          <div className={"mt-3 flex flex-wrap items-center gap-2"}>
            <label className={"inline-flex min-h-[34px] cursor-pointer items-center justify-center rounded-lg border border-[#d9cbd0] bg-white px-3 py-1.5 text-caption font-semibold text-primary focus-within:outline-2 focus-within:outline-offset-3 focus-within:outline-primary"}>
              {value ? '이미지 변경' : '이미지 업로드'}
              <input
                className={"sr-only"}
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
      {source && <ImageCropDialog key={source} source={source} title={title} onClose={() => setSource('')} onApply={onChange} />}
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
      className={"size-full object-cover"}
    />
  );
}
