import { describe, expect, it } from 'vitest';
import { previewLearning } from '../__fixtures__/previewLearning';
import { learningCsvRows } from '../hooks/useLearningActions';
import { activityBuckets } from './charts';
import { buildCsv, csvColumns, csvFileName } from './csv';
import { completedLearners, learnersByDay } from './details';
import {
  applyFilter,
  effectiveFilter,
  filterToQuery,
  learnersInFilter,
  learningActionsState,
  parseFilter,
  type LearningFilter,
} from './filters';
import { calendarOf, niceMax, pearson, pct, sum } from './format';
import { learnerModel, learnerRangeEvents } from './learner';
import { delta, dimensionOf, overviewModel } from './overview';

const { raw, dashboard, details } = previewLearning();
const ov = dashboard.overview;
const cal = calendarOf(ov);
const all = parseFilter(new URLSearchParams(), ov, dashboard.learners);

describe('필터 URL', () => {
  it('비어 있으면 전체 기간·전체 범위', () => {
    expect(all).toEqual({
      from: 0,
      to: 8,
      learner: null,
      track: null,
      level: null,
      device: null,
    });
  });
  it('잘못된 값은 버리고 주차 순서를 바로잡는다', () => {
    const f = parseFilter(
      new URLSearchParams(
        'from=7&to=2&track=없는트랙&level=x&device=iOS&learner=nobody',
      ),
      ov,
      dashboard.learners,
    );
    expect(f).toMatchObject({
      from: 1,
      to: 6,
      track: null,
      level: null,
      device: 'iOS',
      learner: null,
    });
  });
  it('기본값은 URL에 쓰지 않고 1부터 센다', () => {
    expect(filterToQuery(all, 8)).toBe('');
    expect(filterToQuery({ ...all, from: 2, level: 'basic' }, 8)).toBe(
      'from=3&level=basic',
    );
  });
  it('시작을 끝보다 뒤로 옮기면 끝도 따라간다', () => {
    expect(applyFilter({ ...all, to: 3 }, { from: 5 })).toMatchObject({
      from: 5,
      to: 5,
    });
    expect(applyFilter({ ...all, from: 4 }, { to: 2 })).toMatchObject({
      from: 2,
      to: 2,
    });
  });
  it('학습자 검색은 번호만으로도 찾는다', () => {
    const found = learnersInFilter(dashboard.learners, ov, all, '7');
    expect(found.every((a) => a.id.includes('7'))).toBe(true);
    expect(found.length).toBeGreaterThan(0);
  });
});

describe('표기', () => {
  it('눈금 최대값', () => {
    expect([0, 3, 12, 230, 2600].map(niceMax)).toEqual([1, 5, 20, 250, 5000]);
  });
  it('퍼센트·상관계수', () => {
    expect(pct(null)).toBe('–');
    expect(pct(0.1234)).toBe('12.3%');
    expect(
      pearson([
        { x: 1, y: 2 },
        { x: 2, y: 4 },
        { x: 3, y: 6 },
      ]),
    ).toBeCloseTo(1);
    expect(pearson([{ x: 1, y: 1 }])).toBeNull();
  });
  it('기간 문구', () => {
    expect(cal.rangeText(0, 0)).toBe('1주차 (1/1–1/7)');
    expect(cal.rangeText(0, 8)).toBe('1–9주차 (1/1–2/28)');
    expect(cal.partial(8)).toBe(true);
  });
  it('증감 배지 방향', () => {
    expect(delta(0.1, '%')).toEqual({ text: '▲ 10.0%', tone: 'up' });
    expect(delta(-1.5, '점')).toEqual({ text: '▼ 1.5점', tone: 'down' });
    expect(delta(null, '%')).toBeNull();
  });
});

describe('CSV', () => {
  it('BOM·헤더·빈 점수·따옴표 처리', () => {
    const row = Object.fromEntries(
      csvColumns.map((c) => [
        c,
        c === 'score' ? null : c === 'batch_id' ? 'a,"b"' : 'x',
      ]),
    );
    const text = buildCsv([row as never]);
    expect(text.startsWith('﻿log_id,event_time')).toBe(true);
    expect(text).toContain('x,,x,"a,""b""",x');
    expect(csvFileName(new Date(2025, 0, 2, 3, 4))).toBe(
      'learning_logs_20250102_0304.csv',
    );
  });
});

describe('차트 계산', () => {
  it('주 묶음은 3일짜리 마지막 주를 표시한다', () => {
    const b = activityBuckets('week', Array(59).fill(1), 0, cal);
    expect(b).toHaveLength(9);
    expect(b.at(-1)).toMatchObject({ v: 3, part: true, label: '9주*' });
  });
});

describe('화면 계산', () => {
  it('전체 보기 KPI는 필터를 따른다', () => {
    const whole = overviewModel(ov, dashboard.learners, all, cal);
    const ios = overviewModel(
      ov,
      dashboard.learners,
      { ...all, device: 'iOS' },
      cal,
    );
    expect(whole.empty).toBe(false);
    expect(Number(ios.kpis[0].value.replaceAll(',', ''))).toBeLessThan(
      Number(whole.kpis[0].value.replaceAll(',', '')),
    );
    expect(whole.reliability).toBeGreaterThan(0.9);
  });
  it('완료한 학습자 목록과 날짜별 학습자', () => {
    const rows = completedLearners(
      details,
      dashboard.learners,
      all,
      dimensionOf(ov, all),
      cal,
    );
    expect(rows.length).toBeGreaterThan(0);
    expect(rows[0].done).toBeGreaterThanOrEqual(rows.at(-1)!.done);
    const byDay = learnersByDay(details, cal.days);
    expect(byDay[24]).toEqual([]);
    expect(byDay[0].length).toBe(ov.daily.learners[0]);
  });
  it('학습자 보기는 그 학습자 기록만 쓴다', () => {
    const a = dashboard.learners[0];
    const model = learnerModel(
      ov,
      details,
      a,
      { ...all, learner: a.id },
      dimensionOf(ov, all),
      cal,
    );
    expect(model.kpis[0].value).toBe(a.events.toLocaleString('ko-KR'));
    expect(model.contents).toHaveLength(a.started);
  });
});

describe('문서·CSV 버튼', () => {
  const base = {
    hasData: true,
    ready: true,
    empty: false,
    learnerSelected: false,
  };

  it('데이터가 있고 신원이 확인되면 연다', () => {
    expect(learningActionsState(base)).toEqual({
      off: false,
      parentOff: false,
      hint: undefined,
    });
  });

  it('선택 범위에 로그가 없으면 막고 이유를 알려 준다', () => {
    expect(learningActionsState({ ...base, empty: true })).toEqual({
      off: true,
      parentOff: true,
      hint: '배달된 학습 로그가 없어요.',
    });
  });

  it('개인 화면도 범위가 비면 CSV·통합본은 막고, 학부모용은 연다', () => {
    const state = learningActionsState({
      ...base,
      empty: true,
      learnerSelected: true,
    });
    expect(state.off).toBe(true);
    expect(state.parentOff).toBe(false);
  });

  it('데이터가 오기 전이나 신원 확인 전에는 막는다', () => {
    expect(learningActionsState({ ...base, hasData: false }).off).toBe(true);
    expect(learningActionsState({ ...base, ready: false }).off).toBe(true);
  });
});

// 리뷰(PR #57, 12/15)의 재현 조건. 정답은 가짜 원본 로그에서 직접 센다.
describe('필터 범위 일치', () => {
  const F = (p: Partial<LearningFilter>): LearningFilter => ({ ...all, ...p });
  const count = (v: string) => Number(v.replaceAll(',', ''));
  const csv = (f: LearningFilter) => learningCsvRows(f, cal);
  const uniqueLearners = (f: LearningFilter) =>
    new Set(csv(f).map((r) => r.user_id)).size;
  const learnerView = (f: LearningFilter) =>
    learnerModel(
      ov,
      details,
      dashboard.learners.find((a) => a.id === f.learner)!,
      f,
      dimensionOf(ov, f),
      cal,
    );

  it('개인 화면의 범위 로그 수는 CSV 행 수와 같다(0건이면 버튼을 막는 기준)', () => {
    const f = F({ learner: 'learner001', to: 0 });
    expect(csv(f)).toHaveLength(0);
    expect(learnerRangeEvents(details, f, dimensionOf(ov, f), cal)).toBe(0);
  });

  it('활동 학습자와 후보 목록은 CSV의 고유 학습자 수와 같다', () => {
    expect(uniqueLearners(F({ to: 0, level: 'advanced' }))).toBe(10);
    expect(uniqueLearners(F({ to: 0, device: 'iOS' }))).toBe(20);
    for (const p of [
      {},
      { to: 0, level: 'advanced' as const },
      { to: 0, device: 'iOS' as const },
      { from: 2, to: 4, track: ov.tracks[1], device: 'Android' as const },
    ]) {
      const f = F(p);
      const expected = uniqueLearners(f);
      const model = overviewModel(ov, dashboard.learners, f, cal);
      expect(count(model.kpis[1].value)).toBe(expected);
      expect(learnersInFilter(dashboard.learners, ov, f)).toHaveLength(
        expected,
      );
    }
  });

  it('완료는 첫 완료일이 기간 안인 콘텐츠만 센다', () => {
    const firstDone = new Map<string, string>();
    for (const r of raw.logs) {
      if (r.event_name !== 'course_complete') continue;
      const key = r.user_id + '|' + r.content_id;
      const day = r.event_time.slice(0, 10);
      if (!firstDone.has(key) || day < firstDone.get(key)!)
        firstDone.set(key, day);
    }
    for (const [from, to] of [
      [0, 0],
      [2, 3],
    ]) {
      const f = F({ from, to });
      const [start, end] = [cal.weeks[from].start, cal.weeks[to].end];
      const expected = new Set(
        [...firstDone]
          .filter(([, day]) => day >= start && day <= end)
          .map(([key]) => key.split('|')[0]),
      );
      const rows = completedLearners(
        details,
        dashboard.learners,
        f,
        dimensionOf(ov, f),
        cal,
      );
      expect(new Set(rows.map((r) => r.id))).toEqual(expected);
    }
    const week1 = F({ to: 0 });
    const rows = completedLearners(
      details,
      dashboard.learners,
      week1,
      dimensionOf(ov, week1),
      cal,
    );
    expect(rows).toHaveLength(5);
    expect(rows.some((r) => r.id === 'learner110')).toBe(false);
    expect(learnerView(F({ learner: 'learner110', to: 0 })).donut.done).toBe(0);
  });

  it('개인 차트는 기간 안의 이벤트·퀴즈만 쓴다', () => {
    const f = F({ learner: 'learner005', to: 0 });
    const model = learnerView(f);
    expect(sum(model.trackEvents.map((t) => t.value))).toBe(8);
    expect(model.scatter).toEqual([]);
    for (const learner of ['learner005', 'learner110', 'learner018'])
      for (const [from, to] of [
        [0, 0],
        [1, 3],
      ]) {
        const g = F({ learner, from, to });
        expect(sum(learnerView(g).trackEvents.map((t) => t.value))).toBe(
          csv(g).length,
        );
      }
  });

  it('개인 화면과 CSV는 같은 필터를 쓴다(학습자를 고르면 기기는 전체)', () => {
    expect(
      effectiveFilter(F({ learner: 'learner110', device: 'Android' })).device,
    ).toBeNull();
    expect(effectiveFilter(F({ device: 'Android' })).device).toBe('Android');
    expect(csv(F({ learner: 'learner110', device: 'Android' }))).toHaveLength(
      93,
    );
    for (const p of [
      { learner: 'learner110', device: 'Android' as const },
      { learner: 'learner005', to: 0, level: 'advanced' as const },
      { learner: 'learner018', from: 1, to: 2, track: ov.tracks[0] },
    ]) {
      const f = F(p);
      expect(count(learnerView(f).kpis[0].value)).toBe(csv(f).length);
    }
    const g = F({ learner: 'learner110', device: 'Android' });
    expect(learnersInFilter(dashboard.learners, ov, g)).toHaveLength(137);
    expect(
      learnersInFilter(dashboard.learners, ov, effectiveFilter(g)),
    ).toHaveLength(150);
  });

  it('멈춘 지점은 기간 안 미완료 콘텐츠를 기간 끝 진도로 센다', () => {
    const firstDone = new Map<string, string>();
    for (const r of raw.logs)
      if (r.event_name === 'course_complete') {
        const key = r.user_id + '|' + r.content_id;
        const day = r.event_time.slice(0, 10);
        if (!firstDone.has(key) || day < firstDone.get(key)!)
          firstDone.set(key, day);
      }
    for (const learner of ['learner005', 'learner110', 'learner018'])
      for (const [from, to] of [
        [0, 0],
        [1, 3],
        [0, 8],
      ]) {
        const f = F({ learner, from, to });
        const model = learnerView(f);
        const [start, end] = [cal.weeks[from].start, cal.weeks[to].end];
        const bins = Array(10).fill(0);
        for (const c of model.contents) {
          const key = learner + '|' + c.id;
          const day = firstDone.get(key);
          if (day && day >= start && day <= end) continue;
          const upTo = raw.logs.filter(
            (r) =>
              r.user_id + '|' + r.content_id === key &&
              r.event_time.slice(0, 10) <= end,
          );
          const p = Math.min(
            100,
            Math.max(0, ...upTo.map((r) => r.progress_status)),
          );
          bins[Math.min(9, Math.floor(p / 10))] += 1;
        }
        expect(model.stalled.bins).toEqual(bins);
        expect(model.stalled.incomplete).toBe(
          model.donut.total - model.donut.done,
        );
      }
  });
});
