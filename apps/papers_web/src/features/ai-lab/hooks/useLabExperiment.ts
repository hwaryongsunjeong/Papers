'use client';
import { useEffect, useRef, useState } from 'react';
import { demoModels, validCsvFiles } from '../utils/models';
import { demoAccuracy } from '../utils/comparison';
import { requestRate as rateRule, toRequestRate } from '../utils/requestRate';
export function useLabExperiment() {
  const [models, setModels] = useState(demoModels.slice(0, 3));
  const [file, setFile] = useState<File | null>(null);
  const [error, setError] = useState('');
  const [phase, setPhase] = useState<'ready' | 'running' | 'done'>('ready');
  const [active, setActive] = useState(-1);
  const [scores, setScores] = useState<(number | null)[]>([null, null, null]);
  // Preview control only; enforcement will be provided by the evaluation API.
  const [guardrail, setGuardrail] = useState(true);
  // 화면 설정만 둔다. 실제 초당 요청 제한은 평가 API가 적용한다.
  const [requestRate, setRate] = useState<number>(rateRule.initial);
  const setRequestRate = (value: number) => setRate(toRequestRate(value));
  const timers = useRef<ReturnType<typeof setTimeout>[]>([]);
  useEffect(() => () => timers.current.forEach(clearTimeout), []);
  function accept(files: File[]) {
    if (phase !== 'ready') return;
    if (!validCsvFiles(files)) {
      setError('내용이 있는 .csv 파일 하나를 선택해 주세요.');
      return;
    }
    setFile(files[0]);
    setError('');
  }
  function start() {
    if (!file || phase !== 'ready') return;
    setPhase('running');
    setActive(0);
    setError('');
    models.forEach((model, index) => {
      timers.current.push(
        setTimeout(
          () => {
            // Demonstration values only; the AI team's evaluation contract is not defined yet.
            const score = demoAccuracy(model);
            setScores((current) =>
              current.map((s, i) => (i === index ? score : s)),
            );
          },
          650 + index * 3400,
        ),
      );
      timers.current.push(
        setTimeout(
          () => {
            if (index === 2) {
              setPhase('done');
              setActive(-1);
            } else setActive(index + 1);
          },
          3400 + index * 3400,
        ),
      );
    });
  }
  function reset() {
    timers.current.forEach(clearTimeout);
    timers.current = [];
    setPhase('ready');
    setActive(-1);
    setScores([null, null, null]);
    setFile(null);
    setError('');
  }
  return {
    models,
    setModels,
    file,
    error,
    phase,
    active,
    scores,
    guardrail,
    setGuardrail,
    requestRate,
    setRequestRate,
    accept,
    start,
    reset,
  };
}
