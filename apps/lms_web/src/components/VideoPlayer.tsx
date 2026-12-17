'use client';
import { useEffect, useRef, useState } from 'react';
import {
  CheckCircle2,
  Maximize,
  Pause,
  Play,
  RotateCcw,
  Settings,
  SkipForward,
  Volume2,
} from 'lucide-react';
import type { VideoLesson } from '@/data/types';
import { clock } from '@/lib/course';
import { useCompleted } from '@/lib/progress';
import { useLearner } from './LearnerProvider';
import { eventBase, recordEvent } from '@/lib/learning';
import type { LmsEvent } from '@papers/schemas';

const speeds = [1, 1.5, 2, 8];

/**
 * 더미 영상 플레이어. 실제 영상 파일 없이 재생 시간만 흉내 낸다.
 * 90% 이상 보면 학습 완료로 기록한다.
 * DEFAULT: 기획서 v8은 로컬 영상 자산을 쓰도록 정했다. 자산이 준비되면 <video>로 바꾼다.
 */
export function VideoPlayer({
  courseId,
  lesson,
  tone,
  initial,
}: {
  courseId: string;
  lesson: VideoLesson;
  tone: string;
  initial: { position_sec: number; watched_sec: number; completed: boolean };
}) {
  const progress = useCompleted();
  const [playing, setPlaying] = useState(false);
  const [time, setTime] = useState(initial.position_sec);
  const [watched, setWatched] = useState(initial.watched_sec);
  const { selected } = useLearner();
  const started = useRef(false);
  const completedSent = useRef(initial.completed);
  const milestone = useRef(
    Math.floor((initial.watched_sec / lesson.seconds) * 10),
  );
  const ticks = useRef(0);
  const [speed, setSpeed] = useState(1);
  const complete =
    initial.completed || progress.completed(courseId).includes(lesson.id);
  const ratio = Math.min(time / lesson.seconds, 1);
  function emit(
    event_name: LmsEvent['event_name'],
    position = time,
    previous?: number,
    rate = speed,
  ) {
    if (selected)
      recordEvent({
        ...eventBase(selected.user_id, lesson.id),
        event_name,
        position_sec: position,
        previous_position_sec: previous,
        watched_sec: watched,
        playback_rate: rate as 1 | 1.5 | 2 | 8,
      });
  }
  const latest = useRef(emit);
  useEffect(() => {
    latest.current = emit;
  });
  useEffect(
    () => () => {
      if (started.current) latest.current('video_pause');
    },
    [],
  );
  function toggle() {
    if (playing) {
      emit('video_pause');
      setPlaying(false);
    } else {
      emit(started.current ? 'video_resume' : 'video_start');
      started.current = true;
      setPlaying(true);
    }
  }
  function seek(next: number) {
    emit('video_seek', next, time);
    setTime(next);
  }

  useEffect(() => {
    if (!playing) return;
    const timer = setInterval(() => {
      setWatched((w) =>
        Math.min(w + Math.min(speed, lesson.seconds - time), lesson.seconds),
      );
      ticks.current++;
      if (ticks.current % 30 === 0) latest.current('video_heartbeat');
      setTime((t) => {
        const next = Math.min(t + speed, lesson.seconds);
        if (next >= lesson.seconds) setPlaying(false);
        return next;
      });
    }, 1000);
    return () => clearInterval(timer);
  }, [playing, speed, lesson.seconds, time]);

  useEffect(() => {
    const next = Math.floor(ratio * 10);
    if (next > milestone.current) {
      milestone.current = next;
      latest.current('progress_update');
    }
    if (ratio >= 0.9 && !completedSent.current) {
      completedSent.current = true;
      latest.current('video_complete');
    }
  }, [ratio]);

  const ended = time >= lesson.seconds;
  return (
    <div className="overflow-hidden rounded-2xl bg-black shadow-[0_16px_40px_#1b1d2933]">
      <div
        className={`relative grid aspect-video place-items-center bg-gradient-to-br ${tone}`}
      >
        <span className="absolute inset-0 bg-black/35" />
        {!playing && (
          <button
            type="button"
            onClick={() => {
              if (ended) {
                emit('video_replay', 0);
                setTime(0);
                setPlaying(true);
                started.current = true;
              } else toggle();
            }}
            aria-label={ended ? '처음부터 다시 보기' : '재생'}
            className="relative grid size-20 place-items-center rounded-full bg-white/95 text-ink shadow-xl transition-transform hover:scale-105"
          >
            {ended ? (
              <RotateCcw size={30} />
            ) : (
              <Play size={32} className="ml-1 fill-ink" />
            )}
          </button>
        )}
        {playing && (
          <div className="relative text-center text-white">
            <div
              className="mx-auto flex h-10 items-end justify-center gap-1"
              aria-hidden
            >
              {[0, 1, 2, 3, 4].map((i) => (
                <span
                  key={i}
                  className="w-1.5 animate-pulse rounded-full bg-white/80"
                  style={{
                    height: `${14 + ((i * 7) % 22)}px`,
                    animationDelay: `${i * 120}ms`,
                  }}
                />
              ))}
            </div>
            <p className="m-0 mt-3 text-sm text-white/80">
              시연용 영상 · 재생 중
            </p>
          </div>
        )}
        {complete && (
          <span className="absolute top-4 right-4 inline-flex items-center gap-1 rounded-full bg-white/90 px-2.5 py-1 text-xs font-semibold text-good">
            <CheckCircle2 size={14} />
            학습 완료
          </span>
        )}
        <p className="absolute bottom-4 left-5 m-0 max-w-[70%] text-left text-lg font-bold text-white [text-shadow:0_1px_8px_#0006]">
          {lesson.title}
        </p>
      </div>
      <div className="flex items-center gap-3 bg-[#111219] px-4 py-3 text-white">
        <button
          type="button"
          onClick={toggle}
          aria-label={playing ? '일시 정지' : '재생'}
          className="grid size-8 place-items-center rounded-md hover:bg-white/10"
        >
          {playing ? <Pause size={18} /> : <Play size={18} />}
        </button>
        <button
          type="button"
          onClick={() => seek(Math.min(time + 10, lesson.seconds))}
          aria-label="10초 앞으로"
          className="grid size-8 place-items-center rounded-md hover:bg-white/10"
        >
          <SkipForward size={17} />
        </button>
        <span className="text-xs tabular-nums text-white/80">
          {clock(time)} / {clock(lesson.seconds)}
        </span>
        <input
          type="range"
          aria-label="재생 위치"
          min={0}
          max={lesson.seconds}
          value={time}
          onChange={(e) => seek(Number(e.target.value))}
          className="h-1 flex-1 cursor-pointer accent-brand"
        />
        <label className="flex items-center gap-1 text-xs text-white/80">
          <Settings size={15} />
          <select
            aria-label="재생 속도"
            value={speed}
            onChange={(e) => {
              const rate = Number(e.target.value);
              emit('video_rate_change', time, undefined, rate);
              setSpeed(rate);
            }}
            className="bg-transparent text-xs text-white outline-none [&>option]:text-ink"
          >
            {speeds.map((s) => (
              <option key={s} value={s}>
                {s}x
              </option>
            ))}
          </select>
        </label>
        <Volume2 size={17} className="text-white/70" aria-hidden />
        <Maximize size={16} className="text-white/70" aria-hidden />
      </div>
    </div>
  );
}
