// 프리뷰 모드(NEXT_PUBLIC_API_MODE ≠ server)에서 쓰는 학습 로그 데이터.
// 모든 값은 fakeLearningLogs의 가짜 로그에서 계산한다. 실제 학습자 데이터는 없다.
import { aggregateLearningLogs } from './aggregateLearningLogs';
import { generateFakeLearningLogs, type RawLog } from './fakeLearningLogs';

let cache: ReturnType<typeof build> | null = null;
function build() {
  const raw = generateFakeLearningLogs();
  return { raw, ...aggregateLearningLogs(raw) };
}

/** 한 번 만들고 다시 쓴다(시드 고정이라 결과가 항상 같다). */
export const previewLearning = () => (cache ??= build());

/** CSV 저장용 행: 기간(날짜)·기기·학습자·강의·난이도 필터를 적용한 가짜 원본 로그. */
export function previewLogRows({
  startDate,
  endDate,
  device,
  learner,
  track,
  level,
}: {
  startDate: string;
  endDate: string;
  device: string | null;
  learner: string | null;
  track: string | null;
  level: string | null;
}): RawLog[] {
  const { raw } = previewLearning();
  // 강의·난이도는 로그가 아니라 콘텐츠에 있으므로 맞는 콘텐츠 ID를 먼저 고른다.
  const contentIds =
    track || level
      ? new Set(
          raw.contents
            .filter(
              (c) =>
                (!track || c.track_name === track) &&
                (!level || c.difficulty === level),
            )
            .map((c) => c.content_id),
        )
      : null;
  return raw.logs.filter((row) => {
    const day = row.event_time.slice(0, 10);
    return (
      day >= startDate &&
      day <= endDate &&
      (!device || row.device_os === device) &&
      (!learner || row.user_id === learner) &&
      (!contentIds || contentIds.has(row.content_id))
    );
  });
}
