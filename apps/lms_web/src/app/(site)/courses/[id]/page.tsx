import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { CheckCircle2, ChevronRight, Users } from 'lucide-react';
import { courses, findCourse } from '@/data/courses';
import { CourseThumb } from '@/components/CourseThumb';
import { Curriculum } from '@/components/Curriculum';
import { EnrollCard } from '@/components/EnrollCard';
import { RelatedCourse } from '@/components/RelatedCourse';
import { Stars } from '@/components/Stars';

export function generateStaticParams() {
  return courses.map((course) => ({ id: course.id }));
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ id: string }>;
}): Promise<Metadata> {
  const course = findCourse((await params).id);
  return { title: course?.title ?? '강좌' };
}

const anchor =
  'border-b-2 border-transparent py-4 text-sm font-semibold text-sub no-underline hover:text-ink';

const kindName = { video: '영상 강좌', quiz: '퀴즈 강좌' } as const;

/** 강좌 상세: 소개 · 커리큘럼(영상 강좌) 또는 문제 세트(퀴즈 강좌) · 수강평 */
export default async function CoursePage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const course = findCourse((await params).id);
  if (!course) notFound();
  const related = findCourse(course.related);
  const average =
    course.reviews.reduce((sum, r) => sum + r.rating, 0) /
    Math.max(course.reviews.length, 1);
  return (
    <>
      <section className="bg-ink text-white">
        <div className="mx-auto grid max-w-[1200px] items-center gap-8 px-5 py-10 lg:grid-cols-[minmax(0,1fr)_380px]">
          <div className="min-w-0">
            <nav
              aria-label="위치"
              className="flex items-center gap-1 text-xs text-white/60"
            >
              <Link
                href="/courses"
                className="text-white/60 no-underline hover:text-white"
              >
                강좌
              </Link>
              <ChevronRight size={13} />
              <Link
                href={`/courses?type=${course.kind}`}
                className="text-white/60 no-underline hover:text-white"
              >
                {kindName[course.kind]}
              </Link>
              <ChevronRight size={13} />
              <Link
                href={`/courses?category=${course.category}`}
                className="text-white/60 no-underline hover:text-white"
              >
                {course.category}
              </Link>
              <ChevronRight size={13} />
              <span>{course.grade}</span>
            </nav>
            <div className="mt-4 flex flex-wrap gap-1.5">
              <span className="rounded-md bg-white px-2 py-0.5 text-xs font-bold text-ink">
                {kindName[course.kind]}
              </span>
              <span className="rounded-md bg-white/15 px-2 py-0.5 text-xs font-semibold">
                {course.level}
              </span>
              {course.badge && (
                <span className="rounded-md bg-brand px-2 py-0.5 text-xs font-semibold">
                  {course.badge}
                </span>
              )}
            </div>
            <h1 className="mt-3 mb-0 text-3xl leading-tight font-extrabold tracking-tight">
              {course.title}
            </h1>
            <p className="mt-2 mb-0 text-base text-white/75">
              {course.subtitle}
            </p>
            <p className="mt-5 mb-0 flex flex-wrap items-center gap-x-3 gap-y-1 text-sm">
              <span className="flex items-center gap-1.5">
                <Stars rating={course.rating} />
                <strong>{course.rating.toFixed(1)}</strong>
                <span className="text-white/60">
                  ({course.reviewCount.toLocaleString()}개 수강평)
                </span>
              </span>
              <span className="flex items-center gap-1 text-white/75">
                <Users size={14} />
                {course.students.toLocaleString()}명 수강
              </span>
              <span className="text-white/75">{course.instructor.name}</span>
            </p>
            <div className="mt-4 flex flex-wrap gap-1.5">
              {course.tags.map((tag) => (
                <span
                  key={tag}
                  className="rounded-full border border-white/20 px-2.5 py-0.5 text-xs text-white/80"
                >
                  #{tag}
                </span>
              ))}
            </div>
          </div>
          <div className="hidden overflow-hidden rounded-2xl lg:block">
            <CourseThumb course={course} large />
          </div>
        </div>
      </section>

      <div className="sticky top-16 z-20 border-b border-line bg-white">
        <nav
          className="mx-auto flex max-w-[1200px] gap-7 px-5"
          aria-label="강좌 정보"
        >
          <a href="#intro" className={anchor}>
            강좌 소개
          </a>
          <a href="#curriculum" className={anchor}>
            {course.kind === 'video' ? '커리큘럼' : '문제 세트'}
          </a>
          <a href="#reviews" className={anchor}>
            수강평 {course.reviews.length}
          </a>
        </nav>
      </div>

      <div className="mx-auto grid max-w-[1200px] gap-10 px-5 pt-10 lg:grid-cols-[minmax(0,1fr)_340px]">
        <div className="min-w-0 space-y-14">
          <section id="intro" className="scroll-mt-32">
            <h2 className="m-0 text-xl font-bold">강좌 소개</h2>
            <div className="mt-4 space-y-3 text-[15px] leading-7 text-[#3a3d4d]">
              {course.description.map((p) => (
                <p key={p} className="m-0">
                  {p}
                </p>
              ))}
            </div>
            <div className="mt-8 grid gap-4 sm:grid-cols-2">
              <div className="rounded-2xl bg-surface p-5">
                <h3 className="m-0 text-sm font-bold">이런 걸 배워요</h3>
                <ul className="m-0 mt-3 list-none space-y-2 p-0">
                  {course.goals.map((goal) => (
                    <li key={goal} className="flex gap-2 text-sm leading-6">
                      <CheckCircle2
                        size={17}
                        className="mt-0.5 shrink-0 text-brand"
                      />
                      {goal}
                    </li>
                  ))}
                </ul>
              </div>
              <div className="rounded-2xl bg-surface p-5">
                <h3 className="m-0 text-sm font-bold">이런 분께 추천해요</h3>
                <ul className="m-0 mt-3 list-none space-y-2 p-0">
                  {course.audience.map((item) => (
                    <li key={item} className="flex gap-2 text-sm leading-6">
                      <span className="mt-2 size-1.5 shrink-0 rounded-full bg-sub" />
                      {item}
                    </li>
                  ))}
                </ul>
              </div>
            </div>
            <div className="mt-8 flex items-center gap-4 rounded-2xl border border-line p-5">
              <span className="grid size-14 shrink-0 place-items-center rounded-full bg-brand-soft text-lg font-bold text-brand">
                {course.instructor.name.slice(0, 1)}
              </span>
              <div>
                <p className="m-0 text-xs font-semibold text-sub">지식공유자</p>
                <p className="m-0 mt-0.5 font-bold">{course.instructor.name}</p>
                <p className="m-0 mt-1 text-sm text-sub">
                  {course.instructor.intro}
                </p>
              </div>
            </div>
          </section>

          <section id="curriculum" className="scroll-mt-32">
            <Curriculum course={course} />
          </section>

          <section id="reviews" className="scroll-mt-32">
            <h2 className="m-0 text-xl font-bold">수강평</h2>
            <div className="mt-4 flex items-center gap-6 rounded-2xl bg-surface p-6">
              <div className="text-center">
                <p className="m-0 text-4xl font-extrabold">
                  {course.rating.toFixed(1)}
                </p>
                <Stars rating={course.rating} />
                <p className="m-0 mt-1 text-xs text-sub">
                  {course.reviewCount.toLocaleString()}개의 수강평
                </p>
              </div>
              <p className="m-0 text-sm leading-6 text-sub">
                최근 수강평 평균 {average.toFixed(1)}점이에요. 수강평은 강좌를
                들은 학습자만 남길 수 있어요.
              </p>
            </div>
            <ul className="m-0 mt-4 list-none divide-y divide-line p-0">
              {course.reviews.map((review) => (
                <li key={review.author + review.date} className="py-5">
                  <div className="flex items-center gap-2 text-sm">
                    <span className="grid size-8 place-items-center rounded-full bg-surface text-xs font-bold text-sub">
                      {review.author.slice(0, 1)}
                    </span>
                    <strong>{review.author}</strong>
                    <Stars rating={review.rating} size={12} />
                    <span className="ml-auto text-xs text-sub">
                      {review.date}
                    </span>
                  </div>
                  <p className="m-0 mt-2 pl-10 text-sm leading-6 text-[#3a3d4d]">
                    {review.text}
                  </p>
                </li>
              ))}
            </ul>
          </section>
        </div>
        <aside className="space-y-4 lg:sticky lg:top-36 lg:self-start">
          <EnrollCard course={course} />
          {related && <RelatedCourse course={related} from={course.kind} />}
        </aside>
      </div>
    </>
  );
}
