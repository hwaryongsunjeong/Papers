'use client';
import { useEffect, useRef, useState, type ComponentProps } from 'react';
import { cn } from '@/lib/utils';

const edge = 32;

/**
 * 가로로 스크롤되는 영역. 넘친 쪽 가장자리를 그라데이션으로 흐리게 해서
 * 더 스크롤할 수 있다는 것을 알려 준다. 넘치지 않으면 흐림도 없다.
 * 흐림은 mask라서 바깥 배경색과 상관없이 자연스럽게 섞인다.
 */
export function ScrollFade({
  className,
  children,
  ...props
}: ComponentProps<'div'>) {
  const scroller = useRef<HTMLDivElement>(null);
  const [fade, setFade] = useState({ start: false, end: false });

  useEffect(() => {
    const element = scroller.current;
    if (!element) return;
    const update = () => {
      const max = element.scrollWidth - element.clientWidth;
      const start = element.scrollLeft > 1;
      const end = max - element.scrollLeft > 1;
      setFade((current) =>
        current.start === start && current.end === end
          ? current
          : { start, end },
      );
    };
    update();
    element.addEventListener('scroll', update, { passive: true });
    const observer = new ResizeObserver(update);
    observer.observe(element);
    if (element.firstElementChild) observer.observe(element.firstElementChild);
    return () => {
      element.removeEventListener('scroll', update);
      observer.disconnect();
    };
  }, []);

  const startStop = fade.start ? `transparent, #000 ${edge}px` : '#000, #000';
  const endStop = fade.end
    ? `#000 calc(100% - ${edge}px), transparent`
    : '#000, #000';
  const mask = `linear-gradient(to right, ${startStop}, ${endStop})`;

  return (
    <div
      {...props}
      ref={scroller}
      data-fade-start={fade.start}
      data-fade-end={fade.end}
      style={{ maskImage: mask, WebkitMaskImage: mask, ...props.style }}
      className={cn(
        // 메인 영역 전역 규칙(scrollbar-width: thin)보다 앞서도록 !important로 숨긴다.
        'min-w-0 overflow-x-auto overscroll-x-contain [scrollbar-width:none]! [&::-webkit-scrollbar]:hidden',
        className,
      )}
    >
      {children}
    </div>
  );
}
