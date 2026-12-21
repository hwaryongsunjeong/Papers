'use client';
import { useCallback } from 'react';
import { useCatalog } from '@/lib/catalog/use-catalog';
import { getContent, getProgress } from '@/lib/learning';
import { useLearner } from './LearnerProvider';
import { Mp4Player } from './Mp4Player';
import { VideoPlayer } from './VideoPlayer';
import { QuizRunner } from './QuizRunner';
import { LearningSaveStatus } from './LearningSaveStatus';
export function LearningContent({
  trackId,
  contentId,
  kind,
}: {
  trackId: string;
  contentId: string;
  kind: 'video' | 'quiz';
}) {
  const { selected } = useLearner();
  const user = selected?.user_id;
  const load = useCallback(
    async (signal: AbortSignal) => {
      if (!user) return null;
      return {
        content: await getContent(contentId, signal),
        progress: await getProgress(user, contentId, signal),
      };
    },
    [user, contentId],
  );
  const state = useCatalog(user + ':' + contentId, load);
  if (state.error)
    return (
      <div role="alert">
        수업을 불러오지 못했습니다.
        <button className="min-h-11 px-4 text-brand" onClick={state.retry}>
          다시 연결
        </button>
      </div>
    );
  if (!state.data) return <p role="status">수업을 불러오고 있어요.</p>;
  const { content, progress } = state.data;
  if (kind === 'quiz' && !content.questions.length)
    return <p role="status">아직 등록된 퀴즈 문항이 없습니다.</p>;
  if (content.track_id !== trackId || content.content_type !== kind)
    return <p role="alert">수업을 찾을 수 없습니다.</p>;
  return (
    <div className="mx-auto max-w-[960px]" key={user + ':' + contentId}>
      <h1 className="mb-4 text-2xl font-bold">{content.title}</h1>
      <LearningSaveStatus />
      {kind === 'video' && trackId === 'js-basic' ? (
        <Mp4Player
          id={contentId}
          title={content.title}
          seconds={content.duration_sec!}
          initial={progress}
        />
      ) : kind === 'video' ? (
        <VideoPlayer
          courseId={trackId}
          lesson={{
            kind: 'video',
            id: contentId,
            title: content.title,
            seconds: content.duration_sec!,
            summary: content.summary ?? '',
          }}
          tone="from-indigo-500 to-blue-800"
          initial={progress}
        />
      ) : (
        <QuizRunner courseId={trackId} quiz={content} />
      )}
    </div>
  );
}
