import { clsx, type ClassValue } from 'clsx';
import { extendTailwindMerge } from 'tailwind-merge';

// tokens.css @theme에 더한 글자 크기 토큰을 알려 줘야 색상 클래스와 겹친다고 보고 지우지 않는다.
const twMerge = extendTailwindMerge({
  extend: { classGroups: { 'font-size': [{ text: ['caption'] }] } },
});

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

/** 화면 전체에서 쓰는 날짜 표기 `YYYY.MM.DD`(칸반·문서 목록과 같음). 시각은 로컬 날짜로 바꾼다. */
export function formatDay(iso: string) {
  const d = new Date(iso);
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}.${pad(d.getMonth() + 1)}.${pad(d.getDate())}`;
}
