import { describe, expect, it } from 'vitest';
import { departmentDocumentSchema } from '@/features/department/schemas/board';
import { courseLogs } from '../data/courseLogs';
import {
  buildInsights,
  comparisonBase,
  completionRate,
  funnel,
  ratingStats,
} from './analysis';
import {
  courseReportSchema,
  courseReportSummary,
  courseReportDocument,
  courseReportTitle,
  createCourseSnapshot,
  readCourseSnapshot,
} from './report';

const integer = courseLogs.find((c) => c.id === 'integer-m1')!;
const tense = courseLogs.find((c) => c.id === 'tense-basic')!;
const at = '2026-12-12T09:00:00.000Z';

describe('createCourseSnapshot', () => {
  const snapshot = createCourseSnapshot(integer, courseLogs, [], at);

  it('대시보드와 같은 숫자를 만든 시점 그대로 담는다', () => {
    expect(snapshot.generatedAt).toBe(at);
    expect(snapshot.summary.completion).toBe(completionRate(integer));
    expect(snapshot.summary.base).toEqual(comparisonBase(integer, courseLogs));
    expect(snapshot.summary.rating).toBe(ratingStats(integer.reviews).average);
    expect(snapshot.stages).toEqual(funnel(integer));
    expect(snapshot.insights.map((i) => i.title)).toEqual(
      buildInsights(integer, courseLogs)
        .slice(0, 3)
        .map((i) => i.title),
    );
  });

  it('첫 개선 포인트가 가리키는 영상의 시청 곡선과 구간을 담는다', () => {
    expect(snapshot.video?.short).toBe('3강');
    expect(snapshot.video?.leaves[0]).toMatchObject({ from: 390, to: 480 });
    expect(snapshot.video?.rewinds.length).toBeGreaterThan(0);
  });

  it('확인이 필요한 문항만 담는다', () => {
    expect(snapshot.quizItems.map((i) => i.label)).toEqual([
      '퀴즈 2-3',
      '퀴즈 2-5',
    ]);
  });

  it('문서 저장 형식 검사를 통과한다', () => {
    expect(courseReportSchema.safeParse(snapshot).success).toBe(true);
  });

  it('강좌 구성(섹션·영상·퀴즈 수)을 담는다', () => {
    expect(snapshot.course.outline).toEqual({
      sections: 2,
      videos: 4,
      quizzes: 2,
    });
  });

  it('섹션 구조 전에 만든 문서(퀴즈 강좌 이름만 있음)도 읽는다', () => {
    const course = { ...snapshot.course };
    delete course.outline;
    const old = {
      ...snapshot,
      course: { ...course, quizCourseTitle: '정수와 유리수 확인 문제' },
    };
    expect(readCourseSnapshot({ courseReport: old })?.course.outline).toBe(
      undefined,
    );
  });

  it('신호가 없는 과목도 첫 영상으로 문서를 만든다', () => {
    const calm = createCourseSnapshot(tense, courseLogs, [], at);
    expect(calm.insights).toEqual([]);
    expect(calm.video?.short).toBe('1강');
  });
});

describe('courseReportSummary / courseReportTitle', () => {
  it('목록·검색에 쓸 한 줄 요약과 제목을 만든다', () => {
    const snapshot = createCourseSnapshot(integer, courseLogs, [], at);
    expect(courseReportSummary(snapshot)).toBe(
      '완강률 34%(수학 평균 52%) · 별점 3.4 · 개선 포인트 1개: 3강 6:30~8:00 구간 설명을 따라가기 어려워해요',
    );
    expect(courseReportTitle(snapshot)).toBe(
      '과목 분석 리포트 — 중학 수학 1-1 정수와 유리수 개념 완성 (2026.12.12)',
    );
  });
});

describe('readCourseSnapshot', () => {
  it('형식이 맞지 않으면 null을 돌려준다', () => {
    expect(readCourseSnapshot({ courseReport: { version: 2 } })).toBeNull();
    expect(readCourseSnapshot({})).toBeNull();
    const snapshot = createCourseSnapshot(integer, courseLogs, [], at);
    expect(readCourseSnapshot({ courseReport: snapshot })).toEqual(snapshot);
  });
});

describe('courseReportDocument', () => {
  const report = createCourseSnapshot(integer, courseLogs, [], at);

  it('서비스팀 직원·팀장은 칸반 검토 열에 바로 들어가는 수정 불가 문서를 만든다', () => {
    const doc = courseReportDocument(
      { role: 'STAFF', department: 'service' },
      report,
      'doc-1',
    )!;
    expect(doc).toMatchObject({
      id: 'doc-1',
      department: 'service',
      kind: 'lms_course',
      status: '검토',
      title: courseReportTitle(report),
      body: courseReportSummary(report),
      author: '이서준',
      updatedAt: at,
    });
    expect(departmentDocumentSchema.safeParse(doc).success).toBe(true);
    expect(
      courseReportDocument({ role: 'LEAD', department: 'service' }, report, 'd')
        ?.author,
    ).toBe('김민서');
  });

  it('관리자와 LAB팀은 만들 수 없다', () => {
    expect(
      courseReportDocument({ role: 'ADMIN', department: null }, report, 'd'),
    ).toBeNull();
    expect(
      courseReportDocument({ role: 'STAFF', department: 'lab' }, report, 'd'),
    ).toBeNull();
  });
});
