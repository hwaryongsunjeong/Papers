import { learningReportDataSchema } from '@papers/schemas';
import { describe, expect, it } from 'vitest';
import { previewLearning } from '../__fixtures__/previewLearning';
import {
  previewParentReport,
  previewPeriod,
  previewSummaryReport,
} from '../__fixtures__/previewLearningReport';
import { kpiCellBorders } from '../components/KpiCards';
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
import { calendarOf, contentId, niceMax, pearson, pct, sum } from './format';
import {
  learnerModel,
  learnerRangeEvents,
  scoreBin,
  scoreBinText,
} from './learner';
import { delta, dimensionOf, metricIndex, overviewModel } from './overview';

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
  it('핵심 발견 문장은 필터 이름과 같은 "강의"를 쓴다', () => {
    const { insights } = overviewModel(ov, dashboard.learners, all, cal);
    const text = insights
      .map((s) => [s.lead, s.em, s.tail, s.detail].join(''))
      .join(' ');
    expect(text).toContain('강의 간 차이');
    expect(text).not.toContain('트랙');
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

describe('재리뷰 지적(12/16): 기기·KPI·기간 끝 상태', () => {
  const F = (p: Partial<LearningFilter>): LearningFilter => ({ ...all, ...p });
  const RANK: Record<string, number> = {
    course_start: 0,
    video_start: 1,
    progress_update: 1,
    quiz_submit: 2,
    course_complete: 3,
  };
  const meta = new Map(raw.contents.map((c) => [c.content_id, c]));
  const date = (r: { event_time: string }) => r.event_time.slice(0, 10);
  const span = (f: LearningFilter) => [
    cal.weeks[f.from].start,
    cal.weeks[f.to].end,
  ];
  const inDims = (contentId: string, f: LearningFilter) => {
    const c = meta.get(contentId)!;
    return (
      (!f.track || c.track_name === f.track) &&
      (!f.level || c.difficulty === f.level)
    );
  };
  /** 콘텐츠별 첫 완료 [날짜, 기기] */
  const firstDone = new Map<string, [string, string]>();
  for (const r of raw.logs)
    if (r.event_name === 'course_complete') {
      const key = r.user_id + '|' + r.content_id;
      const prev = firstDone.get(key);
      if (!prev || date(r) < prev[0])
        firstDone.set(key, [date(r), r.device_os]);
    }
  const learnerView = (f: LearningFilter) =>
    learnerModel(
      ov,
      details,
      dashboard.learners.find((a) => a.id === f.learner)!,
      f,
      dimensionOf(ov, f),
      cal,
    );

  it('완료 목록은 기기 필터를 시작·완료에 모두 적용한다', () => {
    for (const p of [
      { to: 0, device: 'Web' as const },
      { from: 1, to: 3, device: 'iOS' as const },
      { device: 'Android' as const, level: 'advanced' as const },
    ]) {
      const f = F(p);
      const [start, end] = span(f);
      const started = new Map<string, Set<string>>();
      for (const r of raw.logs)
        if (
          r.device_os === f.device &&
          date(r) >= start &&
          date(r) <= end &&
          inDims(r.content_id, f)
        )
          (
            started.get(r.user_id) ??
            started.set(r.user_id, new Set()).get(r.user_id)!
          ).add(r.content_id);
      const expected = [...started]
        .map(([id, set]) => ({
          id,
          started: set.size,
          done: [...set].filter((c) => {
            const d = firstDone.get(id + '|' + c);
            return d && d[0] >= start && d[0] <= end && d[1] === f.device;
          }).length,
        }))
        .filter((r) => r.done);
      const rows = completedLearners(
        details,
        learnersInFilter(dashboard.learners, ov, f),
        f,
        dimensionOf(ov, f),
        cal,
      );
      const byId = (x: { id: string }, y: { id: string }) =>
        x.id.localeCompare(y.id);
      expect([...rows].sort(byId)).toEqual(expected.sort(byId));
    }
    expect(
      completedLearners(
        details,
        learnersInFilter(dashboard.learners, ov, F({ to: 0, device: 'Web' })),
        F({ to: 0, device: 'Web' }),
        dimensionOf(ov, F({ to: 0, device: 'Web' })),
        cal,
      ),
    ).toEqual([]);
  });

  it('학습 이벤트 KPI는 같은 기간·강의·난이도의 활동 학습자 평균과 비교한다', () => {
    expect(
      learnerView(F({ learner: 'learner119', to: 0, level: 'advanced' }))
        .kpis[0].delta,
    ).toEqual(delta(3 / 4.6 - 1, '%'));
    for (const p of [
      { learner: 'learner119', to: 0, level: 'advanced' as const },
      { learner: 'learner005', from: 1, to: 3 },
      { learner: 'learner018', track: ov.tracks[0] },
    ]) {
      const f = F(p);
      const rows = learningCsvRows({ ...f, learner: null }, cal);
      const own = rows.filter((r) => r.user_id === f.learner).length;
      const avg = rows.length / new Set(rows.map((r) => r.user_id)).size;
      expect(learnerView(f).kpis[0].delta).toEqual(delta(own / avg - 1, '%'));
    }
  });

  it('콘텐츠 표와 강의별 진도는 기간 끝 시점의 단계·진도를 쓴다', () => {
    const l110 = learnerView(F({ learner: 'learner110', to: 0 }));
    const row = (id: string) => l110.contents.find((c) => c.id === id)!;
    expect(row('CONTENT_0062').stage).toBeLessThan(3);
    expect(row('CONTENT_0062').progress).toBe(50);
    expect(row('CONTENT_0083').stage).toBeLessThan(3);
    expect(row('CONTENT_0083').progress).toBe(0);
    for (const learner of ['learner005', 'learner110', 'learner018'])
      for (const [from, to] of [
        [0, 0],
        [1, 3],
        [0, 8],
      ]) {
        const f = F({ learner, from, to });
        const model = learnerView(f);
        const [start, end] = span(f);
        expect(model.contents).toHaveLength(model.donut.total);
        // 표 설명 "마지막 학습일 순"과 같은 순서
        // 가짜 데이터에는 기간 안 활동이 없는 콘텐츠가 없어 날짜가 항상 있다
        const lasts = model.contents.map((c) => c.last!);
        expect(lasts).toEqual([...lasts].sort((x, y) => y - x));
        for (const c of model.contents) {
          const logs = raw.logs.filter(
            (r) => r.user_id === learner && r.content_id === c.id,
          );
          const upTo = logs.filter((r) => date(r) <= end);
          const inRange = upTo.filter((r) => date(r) >= start);
          const done = firstDone.get(learner + '|' + c.id);
          expect(c.stage).toBe(
            done && done[0] <= end
              ? 3
              : Math.max(...upTo.map((r) => RANK[r.event_name])),
          );
          expect(c.progress).toBe(
            Math.min(100, Math.max(0, ...upTo.map((r) => r.progress_status))),
          );
          expect(c.events).toBe(inRange.length);
          const days = inRange.map(date).sort();
          expect(cal.dayLabel(c.first!).replaceAll('.', '-')).toBe(days[0]);
          expect(cal.dayLabel(c.last!).replaceAll('.', '-')).toBe(days.at(-1));
        }
        for (const t of model.progress) {
          const own = model.contents.filter(
            (c) => meta.get(c.id)!.track_name === t.label,
          );
          expect(own).toHaveLength(t.started);
          expect(t.progress).toBeCloseTo(
            sum(own.map((c) => c.progress)) / own.length,
          );
        }
      }
  });

  it('기간 안 활동이 없는 콘텐츠는 학습 기간 없이 표 맨 뒤에 둔다', () => {
    // 가짜 데이터에는 빈 주가 없어, learner110의 한 콘텐츠에서 가운데 주 기록을 지운 복사본을 쓴다
    const copy = structuredClone(details);
    const rec = copy.learners['learner110'];
    const weeksOf = (n: number) =>
      new Set(
        rec.contentDaily
          .filter((e) => e[1] === n)
          .map((e) => cal.weekOfDay(e[0])),
      );
    const [n, w] = rec.contents
      .map((c) => c[0])
      .flatMap((n) => [...weeksOf(n)].map((w) => [n, w] as const))
      .find(([n, w]) => weeksOf(n).has(w - 1) && weeksOf(n).has(w + 1))!;
    rec.contentDaily = rec.contentDaily.filter(
      (e) => !(e[1] === n && cal.weekOfDay(e[0]) === w),
    );
    const f = F({ learner: 'learner110', from: w, to: w });
    const model = learnerModel(
      ov,
      copy,
      dashboard.learners.find((a) => a.id === 'learner110')!,
      f,
      dimensionOf(ov, f),
      cal,
    );
    const gap = model.contents.at(-1)!;
    expect(gap.id).toBe(contentId(n));
    expect([gap.first, gap.last, gap.events]).toEqual([null, null, 0]);
    expect(model.contents).toHaveLength(model.donut.total);
    for (const c of model.contents.slice(0, -1)) {
      expect(cal.weekOfDay(c.first!)).toBe(w);
      expect(cal.weekOfDay(c.last!)).toBe(w);
    }
  });
});

describe('지표 띠 칸 구분선 (/verify M1)', () => {
  const wide2 = '@min-[520px]/learning:border-t-0';
  it('2칸 배치에서 아래 줄 두 칸 모두 위 구분선을 남긴다', () => {
    expect(kpiCellBorders(1)).toContain(wide2);
    expect(kpiCellBorders(2)).not.toContain(wide2);
    expect(kpiCellBorders(3)).not.toContain(wide2);
    expect(kpiCellBorders(3)).toContain('border-t');
  });
  it('2칸·4칸 배치에서 오른쪽 칸은 왼쪽 구분선을 둔다', () => {
    expect(kpiCellBorders(1)).toContain('@min-[520px]/learning:border-l');
    expect(kpiCellBorders(3)).toContain('@min-[520px]/learning:border-l');
    expect(kpiCellBorders(2)).toContain('@min-[800px]/learning:border-l');
    expect(kpiCellBorders(0)).toBe('');
  });
});

describe('정형 문서 데이터 (서버 report_data 모양 · 프리뷰 가짜 집계)', () => {
  const now = new Date('2026-12-16T00:00:00Z');
  const at = (eventTime: string) =>
    Date.parse(eventTime.replace(' ', 'T') + 'Z');
  /** 기간 안 원본 가짜 로그(서버 집계와 다른 방법으로 다시 센다) */
  const logsIn = (kind: 'd7' | 'd30' | 'term', userId?: string) => {
    const p = previewPeriod(kind);
    return raw.logs.filter(
      (l) =>
        at(l.event_time) >= Date.parse(p.from) &&
        at(l.event_time) < Date.parse(p.to) &&
        (!userId || l.user_id === userId),
    );
  };
  type Log = (typeof raw.logs)[number];
  const pairOf = (l: Log) => `${l.user_id}:${l.content_id}`;
  const isQuiz = (l: Log) => l.event_name === 'quiz_submit';
  const counted = (type: string) => type === 'video' || type === 'quiz';
  const finishes = (event: string) =>
    event === 'course_complete' || event === 'quiz_submit';
  const progressRows = (l: { progress: unknown[] }) => l.progress.length;

  it('기간은 서버처럼 한국 시간 자정 기준 [from, to)이고 학기는 가짜 로그 전체다', () => {
    expect(previewPeriod('d7')).toEqual({
      kind: 'd7',
      from: '2025-02-22T15:00:00.000Z',
      to: '2025-03-01T15:00:00.000Z',
    });
    expect(previewPeriod('d30').from).toBe('2025-01-30T15:00:00.000Z');
    expect(previewPeriod('term').from).toBe('2024-12-31T15:00:00.000Z');
    expect(logsIn('term')).toHaveLength(raw.logs.length);
  });

  it('통합본(7일·30일·학기): 합계가 원본 가짜 로그를 서버 정의로 센 값과 같다', () => {
    for (const kind of ['d7', 'd30', 'term'] as const) {
      const report = previewSummaryReport(kind, undefined, now)!;
      const logs = logsIn(kind);
      const { totals, learners, tracks } = report.data;
      const ids = learners.map((l) => l.user_id);
      expect(report.data.period).toEqual(previewPeriod(kind));
      expect(report.data.generated_at).toBe(now.toISOString());
      expect(totals.logs).toBe(logs.length);
      expect(totals.learners).toBe(new Set(logs.map((l) => l.user_id)).size);
      // 영상 시청은 학습자·콘텐츠 쌍, 퀴즈 응시는 재응시 포함 횟수
      const views = new Set(
        logs.filter((l) => l.event_name === 'video_start').map(pairOf),
      );
      expect(totals.video_views).toBe(views.size);
      expect(totals.quiz_attempts).toBe(logs.filter(isQuiz).length);
      expect(sum(learners.map((l) => l.events))).toBe(totals.logs);
      expect(ids).toEqual([...ids].sort());
      // 강좌 집단(기간 안에 처음 시작)은 학습자 진도 줄 안에 있다
      const cohort = sum(tracks.map((t) => t.learners));
      expect(cohort).toBeLessThanOrEqual(sum(learners.map(progressRows)));
      for (const t of tracks) {
        expect(t.completed).toBeLessThanOrEqual(t.learners);
        expect(t.average_progress).toBeGreaterThanOrEqual(0);
        expect(t.average_progress).toBeLessThanOrEqual(100);
      }
      expect(learningReportDataSchema.parse(report)).toEqual(report);
    }
  });

  it('학습자 줄: 평균은 소수 둘째 자리, 진도는 영상·퀴즈 완료 수 내림, 90% 이상이면 완강', () => {
    const report = previewSummaryReport('term', undefined, now)!;
    const { learners, tracks } = report.data;
    // 학기는 모든 시작이 기간 안이라 강좌 집단 = 모든 학습자 진도 줄
    const cohort = sum(tracks.map((t) => t.learners));
    expect(cohort).toBe(sum(learners.map(progressRows)));
    for (const l of learners.slice(0, 30)) {
      const mine = raw.logs.filter((x) => x.user_id === l.user_id);
      const scores = mine.filter(isQuiz).flatMap((x) => x.score ?? []);
      const mean = sum(scores) / scores.length;
      const expected = scores.length ? Math.round(mean * 100) / 100 : null;
      expect(l.average_score).toBe(expected);
      for (const p of l.progress) {
        const track = raw.contents.filter(
          (c) => c.track_name === p.title && counted(c.content_type),
        );
        const ids = new Set(track.map((c) => c.content_id));
        const finished = mine.filter(
          (x) => ids.has(x.content_id) && finishes(x.event_name),
        );
        const done = new Set(finished.map((x) => x.content_id)).size;
        const value = Math.floor((done * 100) / ids.size);
        expect(p.progress).toBe(Math.min(100, value));
        expect(p.completed).toBe(done >= Math.ceil(ids.size * 0.9));
      }
    }
  });

  it('통합본에 학습자를 주면 그 학습자 줄만 담는다(서버 요청의 선택 user_id)', () => {
    const all = previewSummaryReport('d30', undefined, now)!;
    const id = all.data.learners[3].user_id;
    const one = previewSummaryReport('d30', id, now)!;
    expect(one.data.learners).toEqual(
      all.data.learners.filter((l) => l.user_id === id),
    );
    expect(one.data.totals.logs).toBe(logsIn('d30', id).length);
    expect(one.data.totals.learners).toBe(1);
  });

  it('학부모용: 서버와 같은 설명 문장, 기간 안 퀴즈 제출(재응시 포함, 제출 순)만 담는다', () => {
    const summary = previewSummaryReport('d30', undefined, now)!;
    const target = summary.data.learners.find((l) => l.quiz_attempts > 1)!;
    const report = previewParentReport('d30', target.user_id, now)!;
    const { learner, quizzes, narrative } = report.data;
    expect(learner).toEqual(target);
    expect(quizzes).toHaveLength(learner.quiz_attempts);
    const times = quizzes.map((q) => q.submitted_at);
    expect(times).toEqual([...times].sort());
    expect(narrative).toBe(
      `${learner.name} 학습자는 기간 내 영상 ${learner.video_views}개를 시청하고 퀴즈에 ${learner.quiz_attempts}회 응시했습니다. 평균 점수는 ${learner.average_score}점입니다.`,
    );
    // 원본 로그 필드와 보호자 동의는 보고서에 넣지 않는다
    const json = JSON.stringify(report);
    const hidden = ['log_id', 'device_os', 'batch_id', 'consent', 'CONTENT_'];
    for (const field of hidden) expect(json).not.toContain(field);
    expect(learningReportDataSchema.parse(report)).toEqual(report);
  });

  it('범위에 로그가 없으면 만들지 않는다(서버의 NO_LEARNING_DATA)', () => {
    const ids = [...new Set(raw.logs.map((l) => l.user_id))];
    const quiet = ids.find((id) => logsIn('d7', id).length === 0)!;
    expect(quiet).toBeDefined();
    expect(previewParentReport('d7', quiet, now)).toBeNull();
    expect(previewParentReport('term', quiet, now)).not.toBeNull();
    // 등록만 하고 활동이 없는 학습자, 없는 학습자
    expect(previewParentReport('term', 'learner180', now)).toBeNull();
    expect(previewParentReport('term', 'learner999', now)).toBeNull();
    expect(previewSummaryReport('d7', 'learner999', now)).toBeNull();
  });
});

describe('대시보드 숫자 버그(12/17)', () => {
  it('퀴즈 점수 칸: 55점 미만은 첫 칸이고 첫 칸 이름도 그렇게 쓴다', () => {
    expect([0, 54, 55, 59, 60, 64, 95, 99, 100].map(scoreBin)).toEqual([
      0, 0, 0, 0, 1, 1, 8, 8, 9,
    ]);
    expect(scoreBinText(0)).toEqual({ axis: '~59', title: '59점 이하' });
    expect(scoreBinText(1)).toEqual({ axis: '60', title: '60~64점' });
    expect(scoreBinText(8)).toEqual({ axis: '95', title: '95~99점' });
    expect(scoreBinText(9)).toEqual({ axis: '100', title: '100점' });
  });

  // 가짜 데이터 복사본에서 문제 로그 수만 바꿔 신뢰도를 손으로 계산한다
  const withIssues = (beforeJoin: number, unknownLearner: number) => {
    const copy = structuredClone(ov);
    const zero = (a: number[]) => a.map(() => 0);
    copy.quality = {
      unknownLearner: zero(copy.quality.unknownLearner),
      unknownContent: zero(copy.quality.unknownContent),
      scoreOutOfRange: zero(copy.quality.scoreOutOfRange),
      progressOutOfRange: zero(copy.quality.progressOutOfRange),
    };
    copy.quality.unknownLearner[0] = unknownLearner;
    copy.insights.beforeJoin = zero(copy.insights.beforeJoin);
    copy.insights.beforeJoin[0] = beforeJoin;
    return overviewModel(copy, dashboard.learners, all, cal);
  };
  const logs = sum(ov.cells.map((c) => c[metricIndex('events')]));

  it('신뢰도: 가입 전 로그는 분모에 다시 더하지 않는다', () => {
    const m = withIssues(30, 0);
    expect(m.bad).toBe(30);
    expect(m.reliability).toBeCloseTo(1 - 30 / logs, 10);
    expect(m.quality.at(-1)!.share).toBeCloseTo(30 / logs, 10);
  });

  it('신뢰도: 따로 걸러진 로그는 분모에 더한다', () => {
    const m = withIssues(0, 20);
    expect(m.reliability).toBeCloseTo(1 - 20 / (logs + 20), 10);
    expect(m.quality[0].share).toBeCloseTo(20 / (logs + 20), 10);
    const both = withIssues(30, 20);
    expect(both.reliability).toBeCloseTo(1 - 50 / (logs + 20), 10);
  });

  const trend = (weekly: number[]) => {
    const copy = structuredClone(ov);
    copy.weeklyLearners = weekly;
    return overviewModel(copy, dashboard.learners, all, cal).insights[0];
  };

  it('활동 추이: 뒤에 온전한 주가 없으면 "이후 주차"를 뺀다', () => {
    const s = trend([100, 90, 80, 40, 30]);
    expect(s.lead).toBe('4주차부터 활동 학습자 ');
    expect(s.detail).toBe('80명 → 40명.');
    expect(trend([100, 90, 50, 48, 46, 20]).detail).toBe(
      '90명 → 50명. 이후 주차도 47명 안팎에 머물러요.',
    );
  });

  it('활동 추이: 학습자 0명인 주와는 비교하지 않는다', () => {
    const s = trend([0, 0, 10, 5, 4]);
    expect(s.lead).toBe('4주차부터 활동 학습자 ');
    expect(s.em).toBe('50% 감소');
    expect(s.detail).toBe('10명 → 5명.');
  });
});
