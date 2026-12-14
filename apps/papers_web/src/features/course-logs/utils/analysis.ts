import type {
  Aspect,
  CourseLog,
  Lesson,
  Polarity,
  QuizItem,
  Review,
  WatchBin,
} from '../types';

/**
 * 과목 분석: ① 계산 → ② 신호 찾기 → ③ 인사이트 문장.
 * 숫자는 모두 이 파일이 만든다. 문장은 1단계에서 템플릿이며 LLM은 쓰지 않는다.
 * 설계: tracks/fullstack/docs/design/2026-12-11-course-analysis-dashboard.md
 */

// DEFAULT: 신호 기준값. 설계 메모 결정 필요 ⑥에서 서비스팀과 다시 정한다.
export const thresholds = {
  completionGap: 15, // 분류 평균보다 %p 이상 낮으면
  stageDrop: 25, // 한 단계에서 % 이상 빠지면
  binRatio: 2, // 영상 평균의 배 이상이면
  binMinRate: 4, // 그리고 구간 비율이 % 이상일 때만 (작은 흔들림 무시)
  hardItem: 40, // 정답률 % 미만
  misconception: 50, // 오답 중 한 보기에 % 이상
  misconceptionMaxCorrect: 60, // 정답률이 이 값 이상이면 오답 쏠림은 무시한다
  aspectNegative: 40, // 항목 언급 중 부정 % 이상
  aspectMinNegatives: 5, // 그리고 부정 언급 건 이상
  dropoutRatio: 2, // 이탈자 부정 비율이 완강자의 배 이상
  dropoutMinNegatives: 3,
  sparseMentions: 5, // 언급이 건 미만이면 매트릭스에서 흐리게
  confidentStudents: 100,
  binSeconds: 30,
} as const;

export const aspectLabels: Record<Aspect, string> = {
  pace: '설명 속도·난이도',
  length: '영상 길이',
  example: '예제·실습',
  quiz: '퀴즈 난이도',
  delivery: '강사 전달력',
  quality: '화질·음질',
};

const percent = (part: number, whole: number) =>
  whole ? Math.round((part / whole) * 100) : 0;
const average = (values: number[]) =>
  values.length ? values.reduce((sum, v) => sum + v, 0) / values.length : 0;

export function timeLabel(seconds: number) {
  const s = Math.max(0, Math.round(seconds));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
}
const rangeLabel = (from: number, to: number) =>
  `${timeLabel(from)}~${timeLabel(to)}`;

// ① 계산 ---------------------------------------------------------------

export const completionRate = (course: CourseLog) =>
  percent(course.completed, course.started);

/** 같은 분류 과목이 둘 이상이면 분류 평균, 아니면 전체 평균. DEFAULT */
export function comparisonBase(course: CourseLog, all: CourseLog[]) {
  const peers = all.filter((c) => c.category === course.category);
  const pool = peers.length >= 2 ? peers : all;
  return {
    label: peers.length >= 2 ? `${course.category} 평균` : '전체 평균',
    value: Math.round(average(pool.map(completionRate))),
  };
}

export type Stage = {
  key: string;
  label: string;
  count: number;
  /** 수강 시작 대비 % */
  share: number;
  /** 앞 단계 대비 이탈 % */
  drop: number;
  lessonId?: string;
};

export function funnel(course: CourseLog): Stage[] {
  const raw: Omit<Stage, 'share' | 'drop'>[] = [
    { key: 'start', label: '수강 시작', count: course.started },
  ];
  for (const lesson of course.lessons) {
    if (lesson.kind === 'video') {
      raw.push(
        {
          key: `${lesson.id}-start`,
          label: `${lesson.short} 시작`,
          count: lesson.started,
          lessonId: lesson.id,
        },
        {
          key: `${lesson.id}-done`,
          label: `${lesson.short} 90% 시청`,
          count: lesson.finished,
          lessonId: lesson.id,
        },
      );
    } else {
      raw.push({
        key: `${lesson.id}-done`,
        label: `${lesson.short} 제출`,
        count: lesson.finished,
        lessonId: lesson.id,
      });
    }
  }
  raw.push({
    key: 'complete',
    label: '완강',
    count: course.completed,
    lessonId: course.lessons.at(-1)?.id,
  });
  return raw.map((stage, i) => ({
    ...stage,
    share: percent(stage.count, course.started),
    drop: i
      ? Math.max(0, percent(raw[i - 1].count - stage.count, raw[i - 1].count))
      : 0,
  }));
}

export type BinRange = {
  from: number;
  to: number;
  /** 구간 안 최고 비율 % */
  rate: number;
  /** 영상 평균 대비 배수 (소수 한 자리) */
  ratio: number;
};

/** 영상 평균의 2배 이상인 30초 구간을 찾아 이어진 구간끼리 묶는다 */
export function segmentRanges(
  bins: WatchBin[],
  field: 'leaves' | 'rewinds',
): BinRange[] {
  const rates = bins.map((b) => (b.viewers ? b[field] / b.viewers : 0));
  const mean = average(rates.filter((_, i) => bins[i].viewers > 0));
  if (!mean) return [];
  const ranges: BinRange[] = [];
  let open: { start: number; peak: number } | null = null;
  const close = (end: number) => {
    if (!open) return;
    ranges.push({
      from: open.start * thresholds.binSeconds,
      to: end * thresholds.binSeconds,
      rate: Math.round(open.peak * 100),
      ratio: Math.round((open.peak / mean) * 10) / 10,
    });
    open = null;
  };
  rates.forEach((rate, i) => {
    const hit =
      rate >= mean * thresholds.binRatio && rate * 100 >= thresholds.binMinRate;
    if (hit)
      open = open
        ? { ...open, peak: Math.max(open.peak, rate) }
        : { start: i, peak: rate };
    else close(i);
  });
  close(rates.length);
  return ranges;
}

export type QuizStat = QuizItem & {
  total: number;
  correct: number;
  topWrong: number;
  /** 오답 중 가장 많이 고른 보기의 비율 % */
  topWrongShare: number;
};

export function quizStats(items: QuizItem[]): QuizStat[] {
  return items.map((item) => {
    const total = item.picks.reduce((sum, n) => sum + n, 0);
    const wrong = total - item.picks[item.answer];
    const topWrong = item.picks.reduce(
      (best, n, i) =>
        i !== item.answer && (best < 0 || n > item.picks[best]) ? i : best,
      -1,
    );
    return {
      ...item,
      total,
      correct: percent(item.picks[item.answer], total),
      topWrong,
      topWrongShare: percent(item.picks[topWrong] ?? 0, wrong),
    };
  });
}

export type AspectStat = {
  aspect: Aspect;
  positive: number;
  negative: number;
  /** 언급 중 긍정 % */
  satisfaction: number;
  /** 긍정 언급 후기 평균 별점 − 부정 언급 후기 평균 별점 */
  impact: number;
  sparse: boolean;
};

export function aspectSummary(reviews: Review[]): AspectStat[] {
  const overall = average(reviews.map((r) => r.rating));
  return (Object.keys(aspectLabels) as Aspect[]).map((aspect) => {
    const by = (polarity: Polarity) =>
      reviews.filter((r) =>
        r.mentions.some((m) => m.aspect === aspect && m.polarity === polarity),
      );
    const count = (polarity: Polarity) =>
      reviews
        .flatMap((r) => r.mentions)
        .filter((m) => m.aspect === aspect && m.polarity === polarity).length;
    const pos = by('positive');
    const neg = by('negative');
    const positive = count('positive');
    const negative = count('negative');
    const ratingOf = (list: Review[]) =>
      list.length ? average(list.map((r) => r.rating)) : overall;
    return {
      aspect,
      positive,
      negative,
      satisfaction: percent(positive, positive + negative),
      impact: Math.round((ratingOf(pos) - ratingOf(neg)) * 10) / 10,
      sparse: positive + negative < thresholds.sparseMentions,
    };
  });
}

/** 후기 원문에서 표현이 들어 있는 문장 하나 */
export function evidenceSentence(text: string, keyword: string) {
  const sentences = text.split(/(?<=[.!?])\s+/);
  return sentences.find((s) => s.includes(keyword)) ?? text;
}

export type Keyword = {
  keyword: string;
  count: number;
  aspect: Aspect;
  evidence: string;
};

export function keywords(reviews: Review[], polarity: Polarity, limit = 3) {
  const found = new Map<string, Keyword>();
  for (const review of reviews)
    for (const m of review.mentions) {
      if (m.polarity !== polarity) continue;
      const hit = found.get(m.keyword);
      if (hit) hit.count += 1;
      else
        found.set(m.keyword, {
          keyword: m.keyword,
          count: 1,
          aspect: m.aspect,
          evidence: evidenceSentence(review.text, m.keyword),
        });
    }
  return [...found.values()]
    .sort((a, b) => b.count - a.count || a.keyword.localeCompare(b.keyword))
    .slice(0, limit);
}

export type Confidence = '높음' | '중간' | '낮음';
/** DEFAULT: 수강생 100명 이상 + 근거 종류(학습 흐름·퀴즈·후기) 2개 이상 */
export function confidence(students: number, sources: number): Confidence {
  const many = students >= thresholds.confidentStudents;
  const varied = sources >= 2;
  return many && varied ? '높음' : many || varied ? '중간' : '낮음';
}

export function ratingStats(reviews: Review[]) {
  const mentions = reviews.flatMap((r) => r.mentions);
  return {
    average: Math.round(average(reviews.map((r) => r.rating)) * 10) / 10,
    counts: [1, 2, 3, 4, 5].map(
      (star) => reviews.filter((r) => r.rating === star).length,
    ),
    /** 후기 분석 언급 중 긍정 % */
    positiveShare: percent(
      mentions.filter((m) => m.polarity === 'positive').length,
      mentions.length,
    ),
  };
}

// ② 신호 ---------------------------------------------------------------

export type Signal =
  | {
      kind: 'completion';
      value: number;
      base: { label: string; value: number };
    }
  | { kind: 'stage'; stage: Stage; previous: Stage; lessonId?: string }
  | ({ kind: 'segment' | 'rewind'; lessonId: string } & BinRange)
  | { kind: 'item' | 'misconception'; item: QuizStat; lessonId: string }
  | { kind: 'aspect'; stat: AspectStat; quote: string; lessonId?: string }
  | {
      kind: 'dropout';
      aspect: Aspect;
      dropped: number;
      completed: number;
      lessonId?: string;
    };

const negativeOf = (review: Review, aspect: Aspect) =>
  review.mentions.find((m) => m.aspect === aspect && m.polarity === 'negative');

/** 부정 언급의 절반 이상이 같은 수업을 가리키면 그 수업 */
function aspectLesson(reviews: Review[], aspect: Aspect) {
  const lessons = reviews
    .map((r) => negativeOf(r, aspect))
    .filter((m) => m !== undefined)
    .map((m) => m.lessonId);
  const counts = new Map<string, number>();
  for (const id of lessons) if (id) counts.set(id, (counts.get(id) ?? 0) + 1);
  const [best] = [...counts].sort((a, b) => b[1] - a[1]);
  return best && best[1] * 2 >= lessons.length ? best[0] : undefined;
}

export function detectSignals(course: CourseLog, all: CourseLog[]): Signal[] {
  const signals: Signal[] = [];
  const value = completionRate(course);
  const base = comparisonBase(course, all);
  if (base.value - value >= thresholds.completionGap)
    signals.push({ kind: 'completion', value, base });

  const stages = funnel(course);
  stages.forEach((stage, i) => {
    if (i && stage.drop >= thresholds.stageDrop)
      signals.push({
        kind: 'stage',
        stage,
        previous: stages[i - 1],
        lessonId: stage.lessonId,
      });
  });

  for (const video of course.videos) {
    for (const range of segmentRanges(video.bins, 'leaves'))
      signals.push({ kind: 'segment', lessonId: video.lessonId, ...range });
    for (const range of segmentRanges(video.bins, 'rewinds'))
      signals.push({ kind: 'rewind', lessonId: video.lessonId, ...range });
  }

  for (const item of quizStats(course.quiz)) {
    if (item.correct < thresholds.hardItem)
      signals.push({ kind: 'item', item, lessonId: item.concept.lessonId });
    if (
      item.topWrongShare >= thresholds.misconception &&
      item.correct < thresholds.misconceptionMaxCorrect
    )
      signals.push({
        kind: 'misconception',
        item,
        lessonId: item.concept.lessonId,
      });
  }

  const dropped = course.reviews.filter((r) => !r.completed);
  const finished = course.reviews.filter((r) => r.completed);
  for (const stat of aspectSummary(course.reviews)) {
    const lessonId = aspectLesson(course.reviews, stat.aspect);
    if (
      stat.negative >= thresholds.aspectMinNegatives &&
      100 - stat.satisfaction >= thresholds.aspectNegative
    ) {
      const first = course.reviews.find((r) => negativeOf(r, stat.aspect));
      signals.push({
        kind: 'aspect',
        stat,
        lessonId,
        quote: first
          ? evidenceSentence(
              first.text,
              negativeOf(first, stat.aspect)!.keyword,
            )
          : '',
      });
    }
    const droppedNeg = dropped.filter((r) => negativeOf(r, stat.aspect)).length;
    const droppedShare = percent(droppedNeg, dropped.length);
    const finishedShare = percent(
      finished.filter((r) => negativeOf(r, stat.aspect)).length,
      finished.length,
    );
    if (
      droppedNeg >= thresholds.dropoutMinNegatives &&
      droppedShare >= finishedShare * thresholds.dropoutRatio
    )
      signals.push({
        kind: 'dropout',
        aspect: stat.aspect,
        dropped: droppedShare,
        completed: finishedShare,
        lessonId,
      });
  }
  return signals;
}

// ③ 인사이트 ------------------------------------------------------------

export type EvidenceTarget = 'flow' | 'quiz' | 'reviews';
export type Evidence = { text: string; target: EvidenceTarget; quote?: string };
export type Insight = {
  id: string;
  courseId: string;
  lessonId?: string;
  title: string;
  symptom: string;
  evidence: Evidence[];
  hypothesis: string;
  suggestions: string[];
  confidence: Confidence;
  score: number;
};

const headlines: Record<Aspect, string> = {
  pace: '설명을 따라가기 어려워해요',
  length: '영상이 길어 중간에 멈춰요',
  example: '예제가 부족하다고 느껴요',
  quiz: '퀴즈가 수업보다 어렵다고 느껴요',
  delivery: '설명이 잘 전달되지 않아요',
  quality: '화질·음질이 불편해요',
};
const hypotheses: Record<Aspect, (where: string, lesson: string) => string> = {
  pace: (w) =>
    `${w}에서 설명 속도가 빨라 개념을 놓치고, 이후 수업을 포기하는 것으로 보여요.`,
  length: (w, l) =>
    `${l} 영상이 길어 한 번에 보기 부담스럽고, ${w === l ? '중간' : w.replace(`${l} `, '')} 즈음에서 많이 멈추는 것으로 보여요.`,
  example: (w) =>
    `${w}에서 개념만 설명하고 직접 해 볼 예제가 부족한 것으로 보여요.`,
  quiz: (w) =>
    `${w}에서 배운 내용보다 퀴즈 수준이 높아 좌절하는 것으로 보여요.`,
  delivery: (w) => `${w}의 설명 방식이 학생 눈높이와 맞지 않는 것으로 보여요.`,
  quality: (w) => `${w}의 녹음·화질 문제로 집중이 끊기는 것으로 보여요.`,
};
const fixes: Record<Aspect, (where: string, lesson: string) => string> = {
  pace: (w) => `${w} 구간을 둘로 나누고 단계별 예제를 추가하세요.`,
  length: (_, l) => `${l} 영상을 10분 안쪽 두 편으로 나누세요.`,
  example: (w) => `${w}에 따라 해 볼 수 있는 예제를 추가하세요.`,
  quiz: (w) => `${w} 뒤에 쉬운 연습 문제를 두고 퀴즈 해설을 보강하세요.`,
  delivery: (w) => `${w}의 핵심 개념을 정리 화면으로 한 번 더 보여 주세요.`,
  quality: (w) => `${w}의 녹음·화질을 다시 점검하세요.`,
};

const sourceOf = (signal: Signal): EvidenceTarget | null =>
  signal.kind === 'completion'
    ? null
    : signal.kind === 'stage' ||
        signal.kind === 'segment' ||
        signal.kind === 'rewind'
      ? 'flow'
      : signal.kind === 'item' || signal.kind === 'misconception'
        ? 'quiz'
        : 'reviews';

function evidenceOf(
  signal: Signal,
  lessons: Map<string, Lesson>,
): Evidence | null {
  const short = (id?: string) => (id ? (lessons.get(id)?.short ?? '') : '');
  switch (signal.kind) {
    case 'completion':
      return null;
    case 'stage':
      return {
        target: 'flow',
        text: `'${signal.previous.label}' → '${signal.stage.label}' 단계에서 ${signal.stage.drop}% 이탈`,
      };
    case 'segment':
      return {
        target: 'flow',
        text: `${short(signal.lessonId)} ${rangeLabel(signal.from, signal.to)} 구간에서 ${signal.rate}%가 시청을 멈춤 (영상 평균의 ${signal.ratio}배)`,
      };
    case 'rewind':
      return {
        target: 'flow',
        text: `${short(signal.lessonId)} ${rangeLabel(signal.from, signal.to)} 구간 되감기 ${signal.rate}% (영상 평균의 ${signal.ratio}배)`,
      };
    case 'item':
      return {
        target: 'quiz',
        text: `${signal.item.quizShort}-${signal.item.no}번 정답률 ${signal.item.correct}%`,
      };
    case 'misconception':
      return {
        target: 'quiz',
        text: `${signal.item.quizShort}-${signal.item.no}번 정답률 ${signal.item.correct}% · 오답의 ${signal.item.topWrongShare}%가 ${signal.item.topWrong + 1}번 '${signal.item.choices[signal.item.topWrong]}'`,
      };
    case 'aspect':
      return {
        target: 'reviews',
        text: `'${aspectLabels[signal.stat.aspect]}' 부정 후기 ${signal.stat.negative}건 (언급의 ${100 - signal.stat.satisfaction}%)`,
        quote: signal.quote || undefined,
      };
    case 'dropout':
      return {
        target: 'reviews',
        text: `이탈한 학생 후기의 ${signal.dropped}%가 '${aspectLabels[signal.aspect]}' 불만 (완강자 ${signal.completed}%)`,
      };
  }
}

type QuizSignal = Extract<Signal, { kind: 'item' | 'misconception' }>;
const isQuizSignal =
  (kind: QuizSignal['kind']) =>
  (signal: Signal): signal is QuizSignal =>
    signal.kind === kind;

function stageHeadline(signals: Signal[]) {
  const stage = signals.find((s) => s.kind === 'stage')?.stage;
  if (stage?.key.endsWith('-start')) return '다음 수업으로 넘어가지 않아요';
  if (stage?.label.endsWith('제출')) return '퀴즈를 제출하지 않아요';
  if (stage?.key === 'complete') return '마지막 단계에서 멈춰요';
  return '영상을 끝까지 보지 않아요';
}

const evidenceOrder: Signal['kind'][] = [
  'stage',
  'segment',
  'rewind',
  'item',
  'misconception',
  'aspect',
  'dropout',
];

export function buildInsights(course: CourseLog, all: CourseLog[]): Insight[] {
  const signals = detectSignals(course, all);
  const completion = signals.find((s) => s.kind === 'completion');
  const lessons = new Map(course.lessons.map((l) => [l.id, l]));
  const students = course.started;

  // 수업으로 묶는다. 수업이 없는 후기 신호는 항목별로 묶는다.
  const groups = new Map<string, Signal[]>();
  for (const signal of signals) {
    if (signal.kind === 'completion') continue;
    const key =
      signal.lessonId ??
      (signal.kind === 'aspect'
        ? `aspect:${signal.stat.aspect}`
        : signal.kind === 'dropout'
          ? `aspect:${signal.aspect}`
          : 'course');
    groups.set(key, [...(groups.get(key) ?? []), signal]);
  }

  const insights: Insight[] = [...groups].map(([key, group]) => {
    const sorted = [...group].sort(
      (a, b) => evidenceOrder.indexOf(a.kind) - evidenceOrder.indexOf(b.kind),
    );
    const lesson = lessons.get(key);
    const range =
      sorted.find((s) => s.kind === 'segment') ??
      sorted.find((s) => s.kind === 'rewind');
    const where = lesson
      ? range && 'from' in range
        ? `${lesson.short} ${rangeLabel(range.from, range.to)}`
        : lesson.short
      : '강좌 전체';
    const aspect =
      sorted.find((s) => s.kind === 'aspect')?.stat.aspect ??
      sorted.find((s) => s.kind === 'dropout')?.aspect;
    const misconception = sorted.find(isQuizSignal('misconception'));
    const item = misconception ?? sorted.find(isQuizSignal('item'));

    const headline = aspect
      ? headlines[aspect]
      : item
        ? `'${item.item.concept.label}' 개념을 헷갈려해요`
        : sorted.some((s) => s.kind === 'segment')
          ? '많은 학생이 시청을 멈춰요'
          : sorted.some((s) => s.kind === 'rewind')
            ? '여러 번 돌려 봐요'
            : stageHeadline(sorted);
    const title = !lesson
      ? headline
      : range
        ? `${where} 구간 ${headline}`
        : `${where}에서 ${headline}`;

    // 같은 문항의 정답률·오답 쏠림은 한 줄로 쓴다
    const misread = new Set(
      sorted.flatMap((s) => (s.kind === 'misconception' ? [s.item] : [])),
    );
    const evidence = sorted
      .filter((s) => !(s.kind === 'item' && misread.has(s.item)))
      .map((s) => evidenceOf(s, lessons))
      .filter((e): e is Evidence => e !== null);
    const firstEvidence = evidence[0]?.text ?? '';
    const symptom = completion
      ? `완강률 ${completion.value}% · ${completion.base.label}보다 ${completion.base.value - completion.value}%p 낮음`
      : firstEvidence;

    const hypothesis = aspect
      ? hypotheses[aspect](where, lesson?.short ?? where)
      : misconception
        ? `'${misconception.item.concept.label}' 개념에서 많은 학생이 같은 오해를 하고 있을 가능성이 높아요.`
        : item
          ? `'${item.item.concept.label}' 설명이 충분하지 않아 문제에 적용하지 못하는 것으로 보여요.`
          : `${where} 내용이 어렵거나 지루해 흐름이 끊기는 것으로 보여요.`;

    const suggestions: string[] = [];
    if (aspect) suggestions.push(fixes[aspect](where, lesson?.short ?? where));
    if (item) {
      const concept = item.item.concept;
      const conceptWhere = `${lessons.get(concept.lessonId)?.short ?? ''} ${timeLabel(concept.at)}`;
      suggestions.push(
        misconception
          ? `${item.item.quizShort}-${item.item.no}번 해설에 오답 '${item.item.choices[item.item.topWrong]}'의 오해를 짚는 설명을 넣고 ${conceptWhere} 구간으로 연결하세요.`
          : `${conceptWhere} '${concept.label}' 설명에 예시 문제를 하나 더 넣으세요.`,
      );
    }
    if (!suggestions.length)
      suggestions.push(`${where} 구간을 다시 보고 길이·난이도를 점검하세요.`);

    const sources = new Set(sorted.map(sourceOf).filter(Boolean)).size;
    return {
      id: `${course.id}:${key}`,
      courseId: course.id,
      lessonId: lesson?.id,
      title,
      symptom,
      evidence,
      hypothesis,
      suggestions: suggestions.slice(0, 2),
      confidence: confidence(students, sources),
      score: sorted.length + sources * 2,
    };
  });

  return insights.sort((a, b) => b.score - a.score);
}
