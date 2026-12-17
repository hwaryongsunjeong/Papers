// 정형 문서의 핵심 발견·다음 조치. 저장된 report_data만 읽고 규칙으로 정한다(AI·추가 집계 없음).
import { num, pct } from './format';
import type { ParentReportData, SummaryReportData } from './reports';

/**
 * 강좌 로그 분석 리포트 인사이트 카드와 같은 칸(증상·근거·원인 가설·개선 제안).
 * 학습자 이름은 넣지 않는다(이름은 학습자별 표에만 둔다. 나중에 문장을 LLM으로 바꿀 때 입력에 개인정보가 없게).
 */
export type Insight = {
  title: string;
  /** 대표 지표와 비교 기준 차이 */
  symptom: string;
  evidence: string[];
  hypothesis: string;
  suggestions: string[];
  tone: 'good' | 'bad';
};

// DEFAULT: 낮은 평균 점수 기준 70점, 낮은 진도 기준 50%, 학습량 적음 = 이벤트 수가 중앙값의 절반 미만
// (학습자가 4명 이상일 때만 본다: 그보다 적으면 중앙값이 기준 노릇을 못 한다),
// 학부모용 '잘한 점'의 높은 평균 점수 기준 85점
const LOW_SCORE = 70;
const LOW_PROGRESS = 50;
const MIN_LEARNERS_FOR_QUIET = 4;
const HIGH_SCORE = 85;

const median = (xs: number[]) => {
  const s = [...xs].sort((a, b) => a - b);
  const m = Math.floor(s.length / 2);
  return s.length % 2 ? s[m]! : (s[m - 1]! + s[m]!) / 2;
};
const round1 = (n: number) => Math.round(n * 10) / 10;

export function summaryInsights(report: SummaryReportData): Insight[] {
  const { learners, tracks } = report.data;
  const out: Insight[] = [];
  const avgProgress = tracks.length
    ? tracks.reduce((a, t) => a + t.average_progress, 0) / tracks.length
    : 0;
  const lowTrack = [...tracks].sort(
    (a, b) => a.average_progress - b.average_progress,
  )[0];
  if (lowTrack && lowTrack.average_progress < LOW_PROGRESS)
    out.push({
      title: `${lowTrack.title} 진도가 가장 낮아요`,
      symptom: `평균 진도 ${round1(lowTrack.average_progress)}%, 전체 강좌 평균보다 ${round1(lowTrack.average_progress - avgProgress)}%p`,
      evidence: [
        `이 기간 수강자 ${lowTrack.learners}명 중 완강 ${lowTrack.completed}명`,
        `전체 강좌 평균 진도 ${round1(avgProgress)}%`,
      ],
      hypothesis: '앞부분 콘텐츠에서 학습을 이어 가지 못했을 가능성이 있어요.',
      suggestions: [
        '앞부분 영상 길이와 난도를 점검해요.',
        '진도가 멈춘 수강자에게 다음 강의 안내를 보내요.',
      ],
      tone: 'bad',
    });
  const scored = learners.filter((l) => l.average_score !== null);
  const lowScore = scored.filter((l) => (l.average_score ?? 0) < LOW_SCORE);
  if (lowScore.length)
    out.push({
      title: `퀴즈 평균 ${LOW_SCORE}점 미만 학습자가 ${lowScore.length}명이에요`,
      symptom: `응시한 학습자 ${scored.length}명 중 ${Math.round((lowScore.length / scored.length) * 100)}%`,
      evidence: [
        `응시 학습자 평균 점수 중앙값 ${round1(median(scored.map((l) => l.average_score ?? 0)))}점`,
        '명단은 5. 학습자별 상세 표의 평균 점수 칸에서 확인해요.',
      ],
      hypothesis: '퀴즈 앞 영상의 개념을 충분히 익히지 못했을 가능성이 있어요.',
      suggestions: [
        '틀린 퀴즈의 강의를 다시 보도록 안내해요.',
        '자주 틀리는 문항의 보충 자료를 준비해요.',
      ],
      tone: 'bad',
    });
  if (learners.length >= MIN_LEARNERS_FOR_QUIET) {
    const mid = median(learners.map((l) => l.events));
    const quiet = learners.filter((l) => l.events < mid / 2);
    if (quiet.length)
      out.push({
        title: `학습량이 적은 학습자가 ${quiet.length}명이에요`,
        symptom: `이벤트 수가 중앙값(${round1(mid)}건)의 절반 미만`,
        evidence: [
          `활동 학습자 ${learners.length}명 중 ${Math.round((quiet.length / learners.length) * 100)}%`,
          '명단은 5. 학습자별 상세 표의 이벤트 수 칸에서 확인해요.',
        ],
        hypothesis:
          '수강을 시작한 뒤 학습 습관이 자리 잡지 못했을 가능성이 있어요.',
        suggestions: ['학습 독려 연락 대상에 넣어요.'],
        tone: 'bad',
      });
  }
  const bestTrack = [...tracks].sort(
    (a, b) => b.average_progress - a.average_progress,
  )[0];
  if (bestTrack && bestTrack !== lowTrack)
    out.push({
      title: `${bestTrack.title} 진도가 가장 높아요`,
      symptom: `평균 진도 ${round1(bestTrack.average_progress)}%, 전체 강좌 평균보다 +${round1(bestTrack.average_progress - avgProgress)}%p`,
      evidence: [
        `이 기간 수강자 ${bestTrack.learners}명 중 완강 ${bestTrack.completed}명`,
      ],
      hypothesis: '강좌 구성이 학습을 이어 가기 쉬웠을 가능성이 있어요.',
      suggestions: ['구성을 다른 강좌에 참고할 사례로 남겨요.'],
      tone: 'good',
    });
  return out;
}

export type ParentPoints = {
  strengths: string[];
  needs: string[];
  next: string[];
};

export function parentPoints(report: ParentReportData): ParentPoints {
  const { learner, quizzes } = report.data;
  const strengths: string[] = [];
  const needs: string[] = [];
  const next: string[] = [];
  const done = learner.progress.filter((t) => t.completed);
  if (done.length)
    strengths.push(
      `${done.map((t) => t.title).join(', ')} 강좌를 끝까지 마쳤어요.`,
    );
  if (learner.average_score !== null && learner.average_score >= HIGH_SCORE)
    strengths.push(`퀴즈 평균 ${learner.average_score}점으로 이해도가 좋아요.`);
  if (learner.video_views > 0)
    strengths.push(`영상 ${learner.video_views}개를 시청했어요.`);
  const slow = learner.progress.filter(
    (t) => !t.completed && t.progress < LOW_PROGRESS,
  );
  for (const t of slow) {
    needs.push(`${t.title} 진도가 ${t.progress}%예요.`);
    next.push(
      `${t.title} 다음 강의를 이어서 들을 수 있게 함께 시간을 정해 주세요.`,
    );
  }
  const low = quizzes.filter((q) => q.score !== null && q.score < LOW_SCORE);
  if (low.length) {
    needs.push(`${low.length}개 퀴즈가 ${LOW_SCORE}점 미만이에요.`);
    next.push(
      '점수가 낮은 퀴즈의 강의를 다시 보고 재응시하도록 응원해 주세요.',
    );
  }
  if (!next.length) next.push('지금처럼 꾸준히 학습하도록 격려해 주세요.');
  return { strengths, needs, next };
}

export type Bin = { label: string; value: number; focus: boolean };

/** 학습자별 이벤트 수 분포(6칸, 칸 폭은 5의 배수). 칸 이름은 구간 시작값 */
export function eventBins(events: number[]): Bin[] {
  if (!events.length) return [];
  const max = Math.max(...events);
  const step = Math.max(5, Math.ceil(max / 6 / 5) * 5);
  const n = Math.floor(max / step) + 1;
  return Array.from({ length: n }, (_, i) => ({
    label: String(i * step),
    value: events.filter((e) => Math.floor(e / step) === i).length,
    focus: false,
  }));
}

/** 학습자별 퀴즈 평균 점수 분포(10점 구간, 칸 이름은 시작값). 70점 미만 칸을 강조한다 */
export function scoreBins(scores: number[]): Bin[] {
  const edges = [0, 50, 60, 70, 80, 90];
  const labels = ['<50', '50', '60', '70', '80', '90+'];
  return edges.map((lo, i) => {
    const hi = edges[i + 1] ?? Infinity;
    return {
      label: labels[i]!,
      value: scores.filter((v) => v >= lo && v < hi).length,
      focus: lo < LOW_SCORE,
    };
  });
}

/**
 * 강좌별 수강자 비중 목록(수강자 많은 순, 수강자 0명 강좌 제외). 한 줄은 줄바꿈 단위 조각들이다.
 * 트리맵에서 상자가 작아 글자가 빠지는 강좌도 문서(인쇄·PDF)에서 값을 읽을 수 있게 글로 적는다.
 */
export function trackShareLines(
  tracks: SummaryReportData['data']['tracks'],
): { key: string; parts: string[] }[] {
  const enrolled = tracks.reduce((sum, t) => sum + t.learners, 0);
  return [...tracks]
    .filter((t) => t.learners > 0)
    .sort((a, b) => b.learners - a.learners)
    .map((t) => ({
      key: t.track_id,
      parts: [
        `${t.title} ${pct(t.learners / enrolled)}`,
        `수강자 ${num(t.learners)}명`,
        `완강 ${num(t.completed)}명`,
      ],
    }));
}
