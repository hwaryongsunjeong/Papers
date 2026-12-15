import { describe, expect, it } from 'vitest';
import { previewLearning } from '../__fixtures__/previewLearning';
import {
  columnRows,
  donutRows,
  funnelRows,
  radarRows,
  rateRows,
  scoreRows,
  sparkRows,
  splitTip,
  treemapRows,
  typeBarRows,
} from './chartData';
import { calendarOf } from './format';

const cal = calendarOf(previewLearning().dashboard.overview);

describe('차트 데이터(Recharts에 넘기는 행)', () => {
  it('툴팁 문구는 첫 마디를 제목으로, 나머지를 줄로 나눈다', () => {
    expect(splitTip('1주차 (1/1–1/7) · 이벤트 12건 · 3일치')).toEqual({
      title: '1주차 (1/1–1/7)',
      rows: [
        { label: '이벤트 12건', value: '' },
        { label: '3일치', value: '' },
      ],
    });
    expect(splitTip('완료 3개')).toEqual({ title: '완료 3개', rows: [] });
  });

  it('행동 유형 막대는 건수와 전체 대비 비율을 붙이고, 기록이 없으면 비운다', () => {
    const rows = typeBarRows([
      { label: '영상', value: 30 },
      { label: '퀴즈', value: 10 },
    ]);
    expect(rows.map((r) => [r.label, r.value, r.text])).toEqual([
      ['영상', 30, '30건 · 75%'],
      ['퀴즈', 10, '10건 · 25%'],
    ]);
    expect(rows[0].tip).toEqual({
      title: '영상',
      rows: [
        { label: '건수', value: '30건' },
        { label: '전체 대비', value: '75.0%' },
      ],
    });
    expect(typeBarRows([{ label: '영상', value: 0 }])).toEqual([]);
  });

  it('세로 막대 칸은 강조·값 표시를 칸마다 정하고, 0건 칸은 점으로 표시한다', () => {
    const rows = columnRows([0, 4, 9], {
      label: (i) => String(i * 10),
      tip: (n, i) => ({ title: `${i * 10}%`, rows: [] }),
      highlight: (i) => i >= 2,
      showValue: (n, i) => i !== 1,
    });
    expect(rows.map((r) => [r.label, r.value, r.highlight, r.mark])).toEqual([
      ['0', 0, false, 'dot'],
      ['10', 4, false, 'none'],
      ['20', 9, true, 'value'],
    ]);
  });

  it('학습 단계는 시작 대비 비율을 반올림한다', () => {
    const rows = funnelRows([12, 9, 4, 1]);
    expect(rows.map((r) => [r.name, r.count, r.share, r.text])).toEqual([
      ['강의 시작', 12, 100, '12개 · 100%'],
      ['영상 시작', 9, 75, '9개 · 75%'],
      ['퀴즈 제출', 4, 33, '4개 · 33%'],
      ['강의 완료', 1, 8, '1개 · 8%'],
    ]);
  });

  it('점수 추이는 기간 안 점만 선으로 잇고, 끊기 옵션이면 하루 넘게 빈 곳에서 선을 끊는다', () => {
    const points = [
      { d: 0, v: 70, in: false, tip: 'a' },
      { d: 2, v: 80, in: true, tip: 'b' },
      { d: 3, v: 90, in: true, tip: 'c' },
      { d: 6, v: 60, in: true, tip: 'd' },
    ];
    const joined = scoreRows(points, false);
    expect(joined.map((r) => r.line)).toEqual([null, 80, 90, 60]);
    const broken = scoreRows(points, true);
    expect(broken.map((r) => [r.day, r.line])).toEqual([
      [0, null],
      [2, 80],
      [3, 90],
      [4.5, null],
      [6, 60],
    ]);
    expect(broken.filter((r) => r.v != null).map((r) => r.inRange)).toEqual([
      false,
      true,
      true,
      true,
    ]);
    // Recharts는 점이 하나뿐인 선에 점을 그리며 SVG 속성 이름과 같은 필드(d, in)를 요소에 붙인다
    expect(broken.flatMap((r) => Object.keys(r))).not.toContain('in');
    expect(broken.flatMap((r) => Object.keys(r))).not.toContain('d');
  });

  it('주차별 완료율은 시작 조합이 없는 주를 비워 선을 끊고, 일부만 있는 주를 표시한다', () => {
    const last = cal.lastWeek;
    const rows = rateRows([10, 0, 4], [5, 0, 1], last - 2, cal);
    expect(rows.map((r) => r.rate)).toEqual([0.5, null, 0.25]);
    expect(rows.at(-1)!.part).toBe(cal.partial(last));
    expect(rows.at(-1)!.label).toBe(
      `${last + 1}주${cal.partial(last) ? '*' : ''}`,
    );
    expect(rows[0].tip.title).toBe(
      `${last - 1}주차 (${cal.weekLabel(last - 2)})`,
    );
  });

  it('레이더는 기록이 없는 강의를 null로 두고 점수를 붙인다', () => {
    const rows = radarRows([
      { label: 'AI 기초', value: 81.25, count: 4 },
      { label: '보안', value: null, count: 0 },
    ]);
    expect(rows.map((r) => [r.label, r.value])).toEqual([
      ['AI 기초', 81.25],
      ['보안', null],
    ]);
    expect(rows[0].tip.rows).toEqual([
      { label: '평균', value: '81.3점' },
      { label: '퀴즈', value: '4회' },
    ]);
  });

  it('도넛은 완료와 나머지 두 조각이다', () => {
    expect(
      donutRows(3, 8, ' 개').map((r) => [r.key, r.value, r.tip.title]),
    ).toEqual([
      ['done', 3, '완료 3 개'],
      ['rest', 5, '완료 기록 없음 5 개'],
    ]);
  });

  it('트리맵은 큰 순으로 정렬하고, 면적은 비중의 제곱, 진하기는 최소~최대를 0~1로 둔다', () => {
    const rows = treemapRows([
      { label: '작음', value: 1 },
      { label: '없음', value: 0 },
      { label: '큼', value: 3 },
    ]);
    expect(rows.map((r) => [r.name, r.size, r.share, r.heat])).toEqual([
      ['큼', 9, 0.75, 1],
      ['작음', 1, 0.25, 0],
    ]);
    expect(treemapRows([])).toEqual([]);
  });

  it('작은 추이선은 숫자가 두 개 이상일 때만 그리고, 빈 값은 null로 둔다', () => {
    expect(sparkRows([1, null, Number.NaN, 4])).toEqual([
      { i: 0, v: 1 },
      { i: 1, v: null },
      { i: 2, v: null },
      { i: 3, v: 4 },
    ]);
    expect(sparkRows([1, null])).toEqual([]);
  });
});
