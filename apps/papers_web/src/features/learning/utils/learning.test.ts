import { describe, expect, it } from 'vitest';
import {
  previewLearning,
  previewLogRows,
} from '../__fixtures__/previewLearning';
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
import { learnerModel, learnerRangeEvents } from './learner';
import { delta, dimensionOf, overviewModel } from './overview';
import {
  buildParentReport,
  buildSummaryReport,
  learningReportSchema,
} from './reports';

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

describe('정형 문서 스냅샷 (대시보드 기준: 통합본·학부모용)', () => {
  const now = new Date('2026-12-16T00:00:00Z');
  const summaryOf = (filter: LearningFilter) =>
    buildSummaryReport({
      overview: ov,
      learners: dashboard.learners,
      details,
      filter,
      cal,
      now,
    });
  const iso = (off: number) => cal.dateOf(off).toISOString().slice(0, 10);

  it('통합본(전체 보기): 핵심 지표·핵심 발견은 대시보드 화면 값 그대로', () => {
    const f = { ...all, from: 1, to: 3 };
    const report = summaryOf(f);
    const model = overviewModel(ov, dashboard.learners, f, cal);
    expect(report.view).toBe('overview');
    expect(report.range).toEqual({
      from: cal.weeks[1].start,
      to: cal.weeks[3].end,
    });
    expect(report.kpis).toEqual(
      model.kpis.map((k) => ({
        label: k.label,
        value: k.value,
        unit: k.unit,
        foot: k.foot,
        delta: k.delta?.text ?? null,
      })),
    );
    expect(report.insights).toEqual(
      model.insights.map((i) => ({
        label: i.label,
        text: i.lead + i.em + i.tail,
        detail: i.detail,
      })),
    );
    expect(report.insightsTitle).toBe('핵심 발견 (전체 기간)');
  });

  it.each<[string, Partial<LearningFilter>]>([
    ['전체', {}],
    ['2~4주차', { from: 1, to: 3 }],
    ['1주차 · 첫 강의', { from: 0, to: 0, track: ov.tracks[0] }],
    ['기초 · Web', { level: 'basic', device: 'Web' }],
  ])('통합본(%s): 표의 합계가 대시보드 숫자와 같다', (_, change) => {
    const f = { ...all, ...change };
    const report = summaryOf(f);
    const model = overviewModel(ov, dashboard.learners, f, cal);
    // 학습자별 표 = 활동 학습자 KPI의 학습자, 학습 기록 합 = 학습 이벤트 KPI
    expect(report.learners.map((l) => l.id)).toEqual(
      learnersInFilter(dashboard.learners, ov, f)
        .map((a) => a.id)
        .sort(),
    );
    expect(sum(report.learners.map((l) => l.events))).toBe(model.events);
    // 강의별 표의 시작·완료 합 = 완료율 KPI(도넛)의 분모·분자
    expect(sum(report.tracks.map((t) => t.started))).toBe(model.donut.total);
    expect(sum(report.tracks.map((t) => t.completed))).toBe(model.donut.done);
    // 학습자별 시작·완료는 완료 목록과 같은 기준
    const done = completedLearners(
      details,
      dashboard.learners,
      f,
      dimensionOf(ov, f),
      cal,
    );
    for (const r of done) {
      const row = report.learners.find((l) => l.id === r.id);
      expect([row?.started, row?.completed]).toEqual([r.started, r.done]);
    }
  });

  it('통합본(학습자 보기): 학습자 보기의 핵심 지표·발견과 그 학습자 한 줄', () => {
    const f = { ...all, learner: 'learner110' };
    const report = summaryOf(f);
    const a = dashboard.learners.find((x) => x.id === 'learner110')!;
    const ef = effectiveFilter(f);
    const m = learnerModel(ov, details, a, ef, dimensionOf(ov, ef), cal);
    expect(report.view).toBe('learner');
    expect(report.kpis.map((k) => k.value)).toEqual(m.kpis.map((k) => k.value));
    expect(report.insights.map((i) => i.label)).toEqual(
      m.insights.map((i) => i.label),
    );
    expect(report.insightsTitle).toBe('이 학습자의 발견 (전체 기간)');
    expect(report.learners).toHaveLength(1);
    expect(report.learners[0].events).toBe(
      learnerRangeEvents(details, ef, dimensionOf(ov, ef), cal),
    );
    expect(sum(report.tracks.map((t) => t.started))).toBe(m.donut.total);
    expect(sum(report.tracks.map((t) => t.completed))).toBe(m.donut.done);
  });

  it('학부모용: 학습자 요약·상세로 만들고 원본 로그 필드는 넣지 않는다', () => {
    const a = dashboard.learners.find((x) => x.id === 'learner110')!;
    const rec = details.learners['learner110'];
    const report = buildParentReport({
      overview: ov,
      learner: a,
      details,
      cal,
      now,
    });
    expect(report.courses).toEqual(
      a.tracks.map((t) => ({
        track: ov.tracks[t.track],
        started: t.started,
        completed: t.completed,
        avgProgress: t.progress,
      })),
    );
    expect(report.scores).toHaveLength(rec.scores.length);
    const [day, score, content] = rec.scores[0];
    expect(report.scores[0]).toEqual({
      date: iso(day),
      track: ov.tracks[details.contents[String(content)][2]],
      score,
    });
    const scores = rec.scores.map((x) => x[1]);
    expect(report.avgScore).toBe(
      Math.round((sum(scores) / scores.length) * 10) / 10,
    );
    expect(report.range).toEqual({ from: iso(a.firstDay), to: iso(a.lastDay) });
    expect(report.consent).toBe(a.consent);
    expect(report.summary).toContain('learner110');
    const json = JSON.stringify(report);
    for (const field of ['log_id', 'device_os', 'CONTENT_', 'batch_id'])
      expect(json).not.toContain(field);
    expect(learningReportSchema.parse(report)).toEqual(report);
  });
});
