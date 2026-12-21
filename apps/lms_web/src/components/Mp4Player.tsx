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
  const [startedPlayback, setStartedPlayback] = useState(false);
  const [speed, setSpeed] = useState(1);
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
        setSpeed(next);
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
      <div className="relative overflow-hidden rounded-xl bg-[#1c1b26]">
        <video
          onPlaying={() => setStartedPlayback(true)}
          ref={video}
          aria-label={title}
          controls
          playsInline
          preload="metadata"
          className="block aspect-video max-h-[70dvh] w-full bg-black"
          src={`/videos/js-basic/${encodeURIComponent(id)}.mp4`}
          onError={() => setFailed(true)}
          onLoadedMetadata={() => setFailed(false)}
        />
        {!startedPlayback && !failed && (
          <button
            type="button"
            aria-label="영상 재생"
            className="absolute inset-0 grid w-full place-content-center justify-items-center gap-3 bg-[#21212e] text-white"
            onClick={() => {
              void video.current?.play().catch(() => setStartedPlayback(true));
            }}
          >
            <span className="absolute top-[10%] left-[6%] flex items-center gap-2 text-sm font-bold">
              <span className="rounded bg-[#ffda26] p-1.5 text-ink">JS</span>{' '}
              JavaScript Basic
            </span>
            <svg
              width="66"
              height="66"
              viewBox="0 0 64 64"
              aria-hidden
              className="transition-transform hover:scale-110"
            >
              <circle cx="32" cy="32" r="31" fill="white" />
              <path d="M26 20L45 32L26 44Z" fill="#a22346" />
            </svg>
            <span className="text-sm font-bold">
              {initial.position_sec > 0 && !initial.completed
                ? '이어서 재생'
                : '재생하기'}
            </span>
            <span
              className="absolute right-[6%] bottom-[6%] font-mono text-6xl text-white/15 sm:text-9xl"
              aria-hidden
            >
              {'{ }'}
            </span>
          </button>
        )}
      </div>
      <div className="mt-3 flex flex-wrap items-center gap-2 text-xs text-sub">
        <span>재생 속도</span>
        {[1, 1.5, 2].map((n) => (
          <button
            key={n}
            aria-pressed={speed === n}
            className="min-h-9 rounded-lg px-3 font-bold aria-pressed:bg-ink aria-pressed:text-white"
            onClick={() => {
              if (video.current) video.current.playbackRate = n;
            }}
          >
            {n}×
          </button>
        ))}
        {complete && (
          <span className="ml-auto font-bold text-good" role="status">
            학습 완료
          </span>
        )}
      </div>
      {failed && (
        <p role="alert">
          영상을 불러오지 못했어요. 강좌 담당자에게 문의해 주세요.
        </p>
      )}
    </div>
  );
}
