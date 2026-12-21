import type { CourseAnalytics } from '@papers/schemas';
import {
  ReportCell,
  ReportCells,
  ReportCover,
  Sub,
  Unit,
} from '@/features/learning/components/ReportParts';
import {
  reportDate,
  reportDateTime,
  reportPeriodText,
} from '@/features/learning/utils/reports';
import { formatNumber } from './parts';

const levels = { basic: '입문', intermediate: '중급', advanced: '고급' };

export function LiveCourseCover({
  data,
  generatedAt,
}: {
  data: CourseAnalytics;
  generatedAt?: string;
}) {
  const { course, category_benchmark: benchmark } = data;
  return (
    <ReportCover
      label="서비스팀 · 강좌 분석 보고서"
      title={course.title}
      issued={generatedAt && reportDate(generatedAt)}
      meta={
        <>
          <p className="m-0">
            {course.category_name} · {levels[course.difficulty]} · 집계{' '}
            {reportPeriodText(data.period)}
          </p>
          <p className="m-0">집계 갱신 {reportDateTime(data.refreshed_at)}</p>
        </>
      }
    >
      <ReportCells>
        <ReportCell label="별점 평균" first>
          {course.average_rating?.toFixed(1) ?? '—'}
          <Sub>후기 {formatNumber(course.reviews)}건</Sub>
        </ReportCell>
        <ReportCell label="수강 시작">
          {formatNumber(course.cohort_learners)}
          <Unit>명</Unit>
          <Sub>완강 {formatNumber(course.completed_learners)}명</Sub>
        </ReportCell>
        <ReportCell label="완강률">
          {course.completion_rate ?? '—'}
          {course.completion_rate !== null && <Unit>%</Unit>}
          <Sub>
            동일 분류{' '}
            {benchmark.completion_rate === null
              ? '—'
              : `${benchmark.completion_rate}%`}
          </Sub>
        </ReportCell>
        <ReportCell label="평균 퀴즈 점수">
          {course.average_quiz_score ?? '—'}
          {course.average_quiz_score !== null && <Unit>점</Unit>}
          <Sub>응시 {formatNumber(course.quiz_attempts)}회 · 재응시 포함</Sub>
        </ReportCell>
      </ReportCells>
    </ReportCover>
  );
}
