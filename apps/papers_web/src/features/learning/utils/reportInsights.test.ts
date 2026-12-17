import { describe, expect, it } from 'vitest';
import {
  previewParentReport,
  previewSummaryReport,
} from '../__fixtures__/previewLearningReport';
import {
  eventBins,
  parentPoints,
  scoreBins,
  summaryInsights,
  trackShareLines,
} from './reportInsights';
import type { SummaryReportData } from './reports';

const summary = () => {
  const r = previewSummaryReport('d30');
  if (!r) throw new Error('가짜 데이터에 d30 로그가 없어요');
  return r;
};

const withData = (
  base: SummaryReportData,
  data: Partial<SummaryReportData['data']>,
): SummaryReportData => ({ ...base, data: { ...base.data, ...data } });

describe('정형 문서 핵심 발견 규칙', () => {
  it('진도 50% 미만 강좌 중 가장 낮은 강좌를 첫 카드로, 비교 기준 차이와 함께 낸다', () => {
    const base = summary();
    const r = withData(base, {
      tracks: [
        {
          track_id: 'TRACK_01',
          title: 'A',
          learners: 10,
          completed: 1,
          average_progress: 20,
        },
        {
          track_id: 'TRACK_02',
          title: 'B',
          learners: 10,
          completed: 5,
          average_progress: 80,
        },
      ],
      learners: [],
    });
    const [low, best] = summaryInsights(r);
    expect(low?.title).toBe('A 진도가 가장 낮아요');
    expect(low?.symptom).toBe('평균 진도 20%, 전체 강좌 평균보다 -30%p');
    expect(low?.tone).toBe('bad');
    expect(best?.title).toBe('B 진도가 가장 높아요');
    expect(best?.tone).toBe('good');
  });

  it('70점 미만은 경계값 70점을 넣지 않고, 점수 없는 학습자는 셈에서 뺀다', () => {
    const base = summary();
    const row = base.data.learners[0]!;
    const r = withData(base, {
      tracks: [],
      learners: [
        { ...row, user_id: 'u1', name: 'a', average_score: 69.5, events: 10 },
        { ...row, user_id: 'u2', name: 'b', average_score: 70, events: 10 },
        { ...row, user_id: 'u3', name: 'c', average_score: null, events: 10 },
      ],
    });
    const [card] = summaryInsights(r);
    expect(card?.title).toBe('퀴즈 평균 70점 미만 학습자가 1명이에요');
    expect(card?.symptom).toBe('응시한 학습자 2명 중 50%');
  });

  it('카드 문장에 학습자 이름·ID를 넣지 않는다', () => {
    const r = summary();
    const text = JSON.stringify(summaryInsights(r));
    for (const l of r.data.learners) {
      expect(text).not.toContain(l.name);
      expect(text).not.toContain(l.user_id);
    }
  });

  it('학습량 적음은 학습자 4명 이상일 때만, 중앙값 절반 미만을 센다', () => {
    const base = summary();
    const row = base.data.learners[0]!;
    const mk = (events: number, i: number) => ({
      ...row,
      user_id: `u${i}`,
      name: `n${i}`,
      events,
      average_score: null,
    });
    const three = withData(base, { tracks: [], learners: [1, 10, 10].map(mk) });
    expect(summaryInsights(three)).toEqual([]);
    const four = withData(base, {
      tracks: [],
      learners: [1, 10, 10, 10].map(mk),
    });
    expect(summaryInsights(four)[0]?.title).toBe(
      '학습량이 적은 학습자가 1명이에요',
    );
  });
});

describe('분포 구간', () => {
  it('이벤트 수 구간은 5의 배수 폭이고 학습자 수 합이 전체와 같다', () => {
    const events = [0, 3, 14, 15, 29, 89];
    const bins = eventBins(events);
    expect(bins.map((b) => b.label)).toEqual([
      '0',
      '15',
      '30',
      '45',
      '60',
      '75',
    ]);
    expect(bins.reduce((a, b) => a + b.value, 0)).toBe(events.length);
    expect(eventBins([])).toEqual([]);
  });

  it('점수 구간 경계: 69.99는 60점대, 70은 70점대, 100은 90+이고 70 미만만 강조한다', () => {
    const bins = scoreBins([49.9, 50, 69.99, 70, 90, 100]);
    expect(bins.map((b) => b.value)).toEqual([1, 1, 1, 1, 0, 2]);
    expect(bins.map((b) => b.focus)).toEqual([
      true,
      true,
      true,
      false,
      false,
      false,
    ]);
  });
});

describe('학부모용 잘한 점·보강할 점', () => {
  it('완강하지 않은 진도 50% 미만 강좌마다 보강할 점과 다음 단계를 낸다', () => {
    const r = previewParentReport('term', 'learner001');
    if (!r) throw new Error('가짜 데이터에 learner001 로그가 없어요');
    const p = parentPoints(r);
    const slow = r.data.learner.progress.filter(
      (t) => !t.completed && t.progress < 50,
    );
    const isSlow = (n: string) => n.endsWith('% 진행') || n.endsWith('시작 전');
    expect(p.needs.filter(isSlow).length).toBe(slow.length);
    expect(p.next.length).toBeGreaterThan(0);
  });

  it('잘한 점·보강할 점은 짧은 끝맺음으로 쓴다', () => {
    const r = previewParentReport('term', 'learner001');
    const track = r?.data.learner.progress[0];
    if (!r || !track) throw new Error('가짜 데이터에 learner001 로그가 없어요');
    const p = parentPoints({
      ...r,
      data: {
        ...r.data,
        quizzes: [],
        learner: {
          ...r.data.learner,
          video_views: 1,
          average_score: null,
          progress: [
            { ...track, title: '업무자동화', progress: 37, completed: false },
            { ...track, title: '클라우드', progress: 0, completed: false },
          ],
        },
      },
    });
    expect(p.strengths).toEqual(['영상 1개를 시청']);
    expect(p.needs).toEqual([
      '업무자동화 진도 37% 진행',
      '클라우드 아직 시작 전',
    ]);
    expect(p.next).toEqual([
      '업무자동화 다음 강의를 이어서 들을 수 있게 함께 시간을 정해 주세요.',
      '클라우드 첫 강의를 시작할 수 있게 함께 시간을 정해 주세요.',
    ]);
  });
});

describe('강좌별 수강자 비중 목록', () => {
  it('수강자 많은 순, 0명 강좌는 빼고 비중은 수강자 합 대비다', () => {
    const t = (id: string, title: string, learners: number, completed = 0) => ({
      track_id: id,
      title,
      learners,
      completed,
      average_progress: 0,
    });
    const lines = trackShareLines([
      t('TRACK_01', 'A', 1),
      t('TRACK_02', 'B', 3, 2),
      t('TRACK_03', 'C', 0),
    ]);
    expect(lines).toEqual([
      { key: 'TRACK_02', parts: ['B 75.0%', '수강자 3명', '완강 2명'] },
      { key: 'TRACK_01', parts: ['A 25.0%', '수강자 1명', '완강 0명'] },
    ]);
    expect(trackShareLines([])).toEqual([]);
  });
});

describe('학부모용 잘한 점 점수 기준', () => {
  it('평균 85점부터 잘한 점에 넣고 84.99점은 넣지 않는다', () => {
    const r = previewParentReport('term', 'learner001');
    if (!r) throw new Error('가짜 데이터에 learner001 로그가 없어요');
    const at = (score: number | null) =>
      parentPoints({
        ...r,
        data: {
          ...r.data,
          learner: { ...r.data.learner, average_score: score },
        },
      }).strengths.some((t) => t.startsWith('퀴즈 평균'));
    expect(at(85)).toBe(true);
    expect(at(84.99)).toBe(false);
    expect(at(null)).toBe(false);
  });
});
