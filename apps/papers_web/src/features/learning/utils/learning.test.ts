import { describe, expect, it } from 'vitest';
import { previewLearning } from '../__fixtures__/previewLearning';
import { activityBuckets, treemapLayout } from './charts';
import { buildCsv, csvColumns, csvFileName } from './csv';
import { completedLearners, learnersByDay } from './details';
import {
  applyFilter,
  filterToQuery,
  learnersInFilter,
  learningActionsState,
  parseFilter,
} from './filters';
import { calendarOf, niceMax, pearson, pct } from './format';
import { learnerModel } from './learner';
import { delta, dimensionOf, overviewModel } from './overview';

const { dashboard, details } = previewLearning();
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
  it('트리맵 상자는 영역을 빈틈없이 채운다', () => {
    const boxes = treemapLayout([
      { label: 'a', value: 3 },
      { label: 'b', value: 2 },
      { label: 'c', value: 1 },
      { label: 'd', value: 0 },
    ]);
    expect(boxes).toHaveLength(3);
    expect(boxes.reduce((s, b) => s + b.w * b.h, 0)).toBeCloseTo(10_000);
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
    expect(learningActionsState(base)).toEqual({ off: false, hint: undefined });
  });

  it('선택 범위에 로그가 없으면 막고 이유를 알려 준다', () => {
    expect(learningActionsState({ ...base, empty: true })).toEqual({
      off: true,
      hint: '배달된 학습 로그가 없어요.',
    });
  });

  it('학습자를 고른 개인 화면은 범위가 비어도 막지 않는다', () => {
    expect(
      learningActionsState({ ...base, empty: true, learnerSelected: true }).off,
    ).toBe(false);
  });

  it('데이터가 오기 전이나 신원 확인 전에는 막는다', () => {
    expect(learningActionsState({ ...base, hasData: false }).off).toBe(true);
    expect(learningActionsState({ ...base, ready: false }).off).toBe(true);
  });
});
