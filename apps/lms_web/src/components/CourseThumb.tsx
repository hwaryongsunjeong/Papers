import { Cover } from './Artwork';
import {
  BookOpenText,
  CodeXml,
  FlaskConical,
  Landmark,
  Languages,
  Sigma,
} from 'lucide-react';
import type { Course } from '@/data/types';
import { cn } from '@/lib/cn';

export const themes: Record<Course['theme'], string> = {
  indigo: 'from-[#5b5ff0] to-[#2f2fa8]',
  coral: 'from-[#ff8a6b] to-[#e5484d]',
  mint: 'from-[#3ccfa3] to-[#11806a]',
  amber: 'from-[#ffc24b] to-[#f0782d]',
  sky: 'from-[#5ab8ff] to-[#2563d8]',
  plum: 'from-[#b26bf0] to-[#6b2fb3]',
};
export const categoryIcon = {
  수학: Sigma,
  영어: Languages,
  과학: FlaskConical,
  코딩: CodeXml,
  국어: BookOpenText,
  사회: Landmark,
} as const;

export function CourseThumb({
  course,
  className,
}: {
  course: {
    id?: string;
    title: string;
    category: string;
    grade: string;
    theme: string;
  };
  className?: string;
  large?: boolean;
  compact?: boolean;
}) {
  return (
    <div className={cn('overflow-hidden rounded-xl', className)} aria-hidden>
      <Cover id={course.id ?? course.category} />
    </div>
  );
}
