'use client';

import { useEffect, useRef, useState } from 'react';
import type { LmsEvent } from '@papers/schemas';
import { eventBase, recordEvent } from '@/lib/learning';
import { useLearner } from './LearnerProvider';

type Props = {
  id: string;
  title: string;
  seconds: number;
  initial: { position_sec: number; watched_sec: number; completed: boolean };
};

export function Mp4Player({ id, title, seconds, initial }: Props) {
  const video = useRef<HTMLVideoElement>(null);
  const { selected } = useLearner();
  const user = selected?.user_id;
  const [failed, setFailed] = useState(false);
  const [complete, setComplete] = useState(initial.completed);
  const start = useRef(initial);

  useEffect(() => {
    if (!video.current || !user) return;
    const media = video.current;
    const learnerId = user;
    const saved = start.current;
    let position = saved.position_sec;
    let watched = saved.watched_sec;
    let milestone = Math.floor((position * 10) / seconds);
    let completed = saved.completed;
    let started = false;
    let playing = false;
    let restoring = false;
    let seeking = false;
    let replay = position >= seconds;
    let rate: 1 | 1.5 | 2 | 8 = 1;
    let heartbeat = 0;

    function emit(event_name: LmsEvent['event_name'], previous?: number) {
      recordEvent({
        ...eventBase(learnerId, id),
        event_name,
        position_sec: position,
        previous_position_sec: previous,
        watched_sec: watched,
        playback_rate: rate,
      });
    }

    function restore() {
      if (position > 0 && position < media.duration && !replay) {
        restoring = true;
        media.currentTime = position;
      } else position = 0;
    }

    function update() {
      // Chrome은 seeked 직전 timeupdate에서 이미 media.seeking을 해제한다.
      if (seeking || media.seeking || restoring || !playing) return;
      const next = media.ended ? seconds : Math.min(seconds, media.currentTime);
      const delta = Math.max(0, next - position);
      watched = Math.min(seconds, watched + delta);
      heartbeat += delta / rate;
      position = next;
      if (heartbeat >= 30) {
        heartbeat %= 30;
        emit('video_heartbeat');
      }
      const step = Math.floor((position * 10) / seconds);
      if (step > milestone) {
        milestone = step;
        emit('progress_update');
      }
      if (!completed && position / seconds >= 0.9) {
        completed = true;
        setComplete(true);
        emit('video_complete');
      }
    }

    function pause() {
      if (!playing) return;
      update();
      playing = false;
      emit('video_pause');
    }

    const handlers = {
      loadedmetadata: restore,
      playing() {
        if (playing) return;
        playing = true;
        const event = started ? 'video_resume' : 'video_start';
        emit(replay ? 'video_replay' : event);
        started = true;
        replay = false;
      },
      pause,
      ended() {
        pause();
        replay = true;
        position = 0;
      },
      seeking() {
        seeking = true;
      },
      seeked() {
        if (media.seeking) return;
        seeking = false;
        const previous = position;
        position = Math.min(seconds, media.currentTime);
        if (!restoring && started) emit('video_seek', previous);
        restoring = false;
      },
      ratechange() {
        const next = media.playbackRate;
        if (next !== 1 && next !== 1.5 && next !== 2 && next !== 8) {
          media.playbackRate = rate;
          return;
        }
        if (next === rate) return;
        rate = next;
        emit('video_rate_change');
      },
      timeupdate: update,
    };
    if (media.readyState >= 1) restore();
    for (const [name, handler] of Object.entries(handlers))
      media.addEventListener(name, handler);
    return () => {
      for (const [name, handler] of Object.entries(handlers))
        media.removeEventListener(name, handler);
      pause();
    };
  }, [id, seconds, user]);

  return (
    <div>
      <video
        ref={video}
        aria-label={title}
        controls
        playsInline
        preload="metadata"
        className="aspect-video w-full rounded-2xl bg-black"
        src={`/videos/js-basic/${encodeURIComponent(id)}.mp4`}
        onError={() => setFailed(true)}
        onLoadedMetadata={() => setFailed(false)}
      />
      {failed && (
        <p role="alert">
          영상을 불러오지 못했어요. 강좌 담당자에게 문의해 주세요.
        </p>
      )}
      {complete && <p role="status">학습 완료</p>}
    </div>
  );
}
