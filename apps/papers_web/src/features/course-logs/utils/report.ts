import { z } from 'zod';
import type { DepartmentDocument } from '@/features/department/schemas/board';
import type { PreviewIdentity } from '@/features/department/utils/identity';
import { period } from '../data/courseLogs';
import type { CourseLog, Improvement } from '../types';
import {
  aspectLabels,
  aspectSummary,
  buildInsights,
  comparisonBase,
  completionRate,
  funnel,
  keywords,
  quizStats,
  ratingStats,
  segmentRanges,
  thresholds,
} from './analysis';

/**
 * 과목 분석 리포트 문서의 스냅샷. 만든 시점의 숫자를 그대로 저장하고,
 * 문서는 이 값으로 대시보드와 같은 차트를 읽기 전용으로 그린다(AI LAB lab_report와 같은 방식).
 */
const aspect = z.enum(
  Object.keys(aspectLabels) as [
    keyof typeof aspectLabels,
    ...(keyof typeof aspectLabels)[],
  ],
);
const range = z.object({
  from: z.number(),
  to: z.number(),
  rate: z.number(),
  ratio: z.number(),
});

export const courseReportSchema = z.object({
  version: z.literal(1),
  generatedAt: z.string(),
  period: z.object({ from: z.string(), to: z.string() }),
  course: z.object({
    id: z.string(),
    title: z.string(),
    category: z.string(),
    level: z.string(),
    instructor: z.string(),
    /** 섹션 구조로 바꾼 뒤(2026-12-14) 만든 문서에만 있다. 이전 문서는 퀴즈 강좌 이름만 있었다. */
    outline: z
      .object({
        sections: z.number(),
        videos: z.number(),
        quizzes: z.number(),
      })
      .optional(),
  }),
  summary: z.object({
    started: z.number(),
    completed: z.number(),
    completion: z.number(),
    base: z.object({ label: z.string(), value: z.number() }),
    rating: z.number(),
    reviews: z.number(),
    positiveShare: z.number(),
  }),
  stages: z.array(
    z.object({
      key: z.string(),
      label: z.string(),
      count: z.number(),
      share: z.number(),
      drop: z.number(),
      lessonId: z.string().optional(),
    }),
  ),
  video: z
    .object({
      short: z.string(),
      title: z.string(),
      seconds: z.number(),
      bins: z.array(
        z.object({
          viewers: z.number(),
          leaves: z.number(),
          rewinds: z.number(),
        }),
      ),
      leaves: z.array(range),
      rewinds: z.array(range),
    })
    .nullable(),
  aspects: z.array(
    z.object({
      aspect,
      positive: z.number(),
      negative: z.number(),
      satisfaction: z.number(),
      impact: z.number(),
      sparse: z.boolean(),
    }),
  ),
  keywords: z.object({
    positive: z.array(
      z.object({
        keyword: z.string(),
        count: z.number(),
        aspect,
        evidence: z.string(),
      }),
    ),
    negative: z.array(
      z.object({
        keyword: z.string(),
        count: z.number(),
        aspect,
        evidence: z.string(),
      }),
    ),
  }),
  quizItems: z.array(
    z.object({
      label: z.string(),
      prompt: z.string(),
      correct: z.number(),
      topWrongShare: z.number(),
      topWrongChoice: z.string(),
    }),
  ),
  insights: z.array(
    z.object({
      title: z.string(),
      symptom: z.string(),
      evidence: z.array(
        z.object({
          text: z.string(),
          target: z.enum(['flow', 'quiz', 'reviews']),
          quote: z.string().optional(),
        }),
      ),
      hypothesis: z.string(),
      suggestions: z.array(z.string()),
      confidence: z.enum(['높음', '중간', '낮음']),
    }),
  ),
  improvements: z.array(
    z.object({
      date: z.string(),
      status: z.enum(['완료', '예정']),
      action: z.string(),
      effect: z
        .array(
          z.object({
            label: z.string(),
            before: z.number(),
            after: z.number(),
            unit: z.string(),
          }),
        )
        .optional(),
    }),
  ),
});
export type CourseReport = z.infer<typeof courseReportSchema>;

export function createCourseSnapshot(
  course: CourseLog,
  all: CourseLog[],
  improvements: Improvement[],
  generatedAt = new Date().toISOString(),
): CourseReport {
  const rating = ratingStats(course.reviews);
  const insights = buildInsights(course, all).slice(0, 3);
  const videoLessons = course.lessons.filter((l) => l.kind === 'video');
  const focus =
    videoLessons.find((l) => insights.some((i) => i.lessonId === l.id)) ??
    videoLessons[0];
  const log = course.videos.find((v) => v.lessonId === focus?.id);
  return {
    version: 1,
    generatedAt,
    period: { from: period.from, to: period.to },
    course: {
      id: course.id,
      title: course.title,
      category: course.category,
      level: course.level,
      instructor: course.instructor,
      outline: {
        sections: course.sections.length,
        videos: videoLessons.length,
        quizzes: course.lessons.filter((l) => l.kind === 'quiz').length,
      },
    },
    summary: {
      started: course.started,
      completed: course.completed,
      completion: completionRate(course),
      base: comparisonBase(course, all),
      rating: rating.average,
      reviews: course.reviews.length,
      positiveShare: rating.positiveShare,
    },
    stages: funnel(course),
    video:
      focus && log
        ? {
            short: focus.short,
            title: focus.title,
            seconds: focus.seconds ?? log.bins.length * thresholds.binSeconds,
            bins: log.bins,
            leaves: segmentRanges(log.bins, 'leaves'),
            rewinds: segmentRanges(log.bins, 'rewinds'),
          }
        : null,
    aspects: aspectSummary(course.reviews),
    keywords: {
      positive: keywords(course.reviews, 'positive'),
      negative: keywords(course.reviews, 'negative'),
    },
    quizItems: quizStats(course.quiz)
      .filter(
        (i) =>
          i.correct < thresholds.hardItem ||
          (i.topWrongShare >= thresholds.misconception &&
            i.correct < thresholds.misconceptionMaxCorrect),
      )
      .map((i) => ({
        label: `${i.quizShort}-${i.no}`,
        prompt: i.prompt,
        correct: i.correct,
        topWrongShare: i.topWrongShare,
        topWrongChoice: i.choices[i.topWrong] ?? '',
      })),
    insights: insights.map((i) => ({
      title: i.title,
      symptom: i.symptom,
      evidence: i.evidence,
      hypothesis: i.hypothesis,
      suggestions: i.suggestions,
      confidence: i.confidence,
    })),
    improvements: improvements.map((i) => ({
      date: i.date,
      status: i.status,
      action: i.action,
      effect: i.effect,
    })),
  };
}

const dateLabel = (iso: string) => iso.slice(0, 10).replaceAll('-', '.');

export const courseReportTitle = (report: CourseReport) =>
  `과목 분석 리포트 — ${report.course.title} (${dateLabel(report.generatedAt)})`;

/** 문서 본문·목록 미리보기에 쓰는 한 줄 요약 */
export function courseReportSummary(report: CourseReport) {
  const { summary, insights } = report;
  const head = `완강률 ${summary.completion}%(${summary.base.label} ${summary.base.value}%) · 별점 ${summary.rating}`;
  return insights.length
    ? `${head} · 개선 포인트 ${insights.length}개: ${insights[0].title}`
    : `${head} · 기준을 넘는 신호 없음`;
}

export function readCourseSnapshot(doc: {
  courseReport?: unknown;
}): CourseReport | null {
  const parsed = courseReportSchema.safeParse(doc.courseReport);
  return parsed.success ? parsed.data : null;
}

/**
 * 과목 분석 리포트 문서. 서비스팀 직원·팀장만 만들며, 정형 문서라 생성 즉시 검토 대기 열에 들어간다.
 * 수정 불가는 뷰어가 kind로 판단한다(일반 문서만 수정 가능).
 */
export function courseReportDocument(
  identity: PreviewIdentity,
  report: CourseReport,
  id: string,
): DepartmentDocument | null {
  if (identity.role === 'ADMIN' || identity.department !== 'service')
    return null;
  return {
    id,
    department: 'service',
    kind: 'lms_course',
    courseReport: report,
    status: '검토',
    title: courseReportTitle(report),
    body: courseReportSummary(report),
    author: identity.role === 'LEAD' ? '김민서' : '이서준',
    updatedAt: report.generatedAt,
    reason: '',
  };
}
