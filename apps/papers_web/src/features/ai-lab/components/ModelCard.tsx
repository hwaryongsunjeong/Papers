'use client';
import { useModelCardMotion } from '../hooks/useModelCardMotion';
import { LockKeyhole, ArrowUpRight, Check, FileText } from 'lucide-react';
import { Button } from '@/components/ui';
import { demoModels } from '../utils/models';

export function ModelCard({
  index,
  model,
  onChange,
  running,
  active,
  score,
  completed,
  onDetails,
}: {
  index: number;
  model: string;
  onChange: (value: string) => void;
  running: boolean;
  active: boolean;
  score: number | null;
  completed: boolean;
  onDetails: () => void;
}) {
  const { paper, scan, seal, ring, number } = useModelCardMotion({
    model,
    index,
    running,
    active,
    score,
  });
  const letter = String.fromCharCode(65 + index);
  return (
    <article
      data-model-card
      className={`flex min-w-0 flex-col overflow-hidden rounded-xl border bg-background transition-colors duration-300 ${active ? 'border-primary/45' : 'border-border'}`}
    >
      <header className="flex items-center justify-between px-5 pb-4 pt-5">
        <div className="flex items-center gap-2">
          <span className="grid size-6 place-items-center rounded-md bg-muted text-xs font-semibold">
            {letter}
          </span>
          <span className="text-sm font-semibold">후보 모델</span>
        </div>
        <span
          className={`flex items-center gap-1.5 text-xs ${active ? 'text-primary' : 'text-muted-foreground'}`}
        >
          {score !== null ? (
            <Check size={13} />
          ) : (
            <span
              className={`size-1.5 rounded-full ${active ? 'bg-primary' : 'bg-border'}`}
            />
          )}{' '}
          {score !== null
            ? '평가 완료'
            : active
              ? '평가 중'
              : running
                ? '순서 대기'
                : '선택 완료'}
        </span>
      </header>
      <div className="relative mx-4 flex h-[196px] items-end justify-center overflow-hidden rounded-lg bg-[#f5f4f2] px-6 pt-6">
        <div
          aria-hidden
          className="absolute bottom-[-8px] h-[172px] w-[82%] max-w-[224px] rotate-[-4deg] rounded-t-md border border-[#e6e3df] bg-[#eeece8]"
        />
        <div
          ref={paper}
          className="relative flex h-[176px] w-full max-w-[224px] flex-col overflow-hidden rounded-t-md border border-[#e7e3dd] bg-[#fffefa] px-5 pt-5 shadow-[0_4px_14px_#29221a08]"
        >
          <div className="flex items-center justify-between border-b border-[#eeebe5] pb-3">
            <span className="flex items-center gap-1.5 text-[10px] font-semibold tracking-wider text-[#8a8176]">
              <FileText size={12} /> PAPERS LAB
            </span>
            <span className="text-[10px] text-[#a29a90]">{letter} / 03</span>
          </div>
          {score === null ? (
            <div className="relative flex-1 pt-5">
              <span className="block font-serif text-[32px] leading-none text-[#34302b]">
                {model.split(' · ')[0]}
              </span>
              <p className="pt-2 text-xs text-[#9b938a]">
                {model.split(' · ')[1]}
              </p>
              <div className="mt-5 space-y-2" aria-hidden>
                {[100, 78, 90].map((n) => (
                  <div
                    data-paper-line
                    key={n}
                    className="h-1 rounded-full bg-[#ebe7e0]"
                    style={{ width: `${n}%` }}
                  />
                ))}
              </div>
              <div
                ref={seal}
                className={`absolute bottom-4 right-0 grid size-12 -rotate-[10deg] place-items-center rounded-full border border-dashed border-primary/45 bg-[#fffefa] text-primary ${running ? '' : 'invisible'}`}
              >
                <LockKeyhole size={17} />
              </div>
            </div>
          ) : (
            <svg
              viewBox="0 0 180 156"
              className="mx-auto h-[123px] w-[144px] max-w-full"
              role="img"
              aria-label={`모의 점수 ${score}점`}
            >
              <circle
                cx="90"
                cy="77"
                r="56"
                fill="none"
                stroke="#eeebe5"
                strokeWidth="5"
              />
              <circle
                ref={ring}
                cx="90"
                cy="77"
                r="56"
                fill="none"
                strokeWidth="5"
                strokeLinecap="round"
                strokeDasharray="351.86"
                strokeDashoffset="351.86"
                transform="rotate(-90 90 77)"
              />
              <text
                ref={number}
                x="90"
                y="86"
                textAnchor="middle"
                fontSize="38"
                fontWeight="500"
                fill="#34302b"
              >
                0
              </text>
              <text
                x="90"
                y="105"
                textAnchor="middle"
                fontSize="10"
                fill="#9b938a"
              >
                100점 기준 · 모의 평가
              </text>
            </svg>
          )}
          {active && score === null && (
            <div
              ref={scan}
              aria-hidden
              className="pointer-events-none absolute left-0 right-0 top-10 h-8 border-b border-primary/25 bg-gradient-to-b from-transparent to-primary/5"
            />
          )}
        </div>
      </div>
      <div className="px-5 pb-5 pt-4">
        <div className="mb-3 flex items-center justify-between">
          <span className="text-sm font-semibold">{model.split(' · ')[0]}</span>
          <span className="text-xs text-muted-foreground">
            {model.split(' · ')[1]}
          </span>
        </div>
        {completed ? (
          <Button
            variant="outline"
            className="h-10 w-full font-medium shadow-none"
            onClick={onDetails}
          >
            자세히 보기 <ArrowUpRight size={15} />
          </Button>
        ) : running ? (
          <Button
            variant="outline"
            disabled
            className="h-10 w-full bg-muted/50 font-medium shadow-none"
          >
            <LockKeyhole size={14} />
            모델 잠김
          </Button>
        ) : (
          <select
            aria-label={`모델 ${letter} 선택`}
            value={model}
            onChange={(e) => onChange(e.target.value)}
            className="h-10 w-full rounded-xl border border-input bg-background px-3 text-sm text-foreground outline-none focus-visible:ring-2 focus-visible:ring-ring"
          >
            {demoModels.map((m) => (
              <option key={m}>{m}</option>
            ))}
          </select>
        )}
      </div>
    </article>
  );
}
