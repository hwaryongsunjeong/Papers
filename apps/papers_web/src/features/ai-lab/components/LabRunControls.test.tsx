import { renderToStaticMarkup } from 'react-dom/server';
import { expect, it, vi } from 'vitest';
import type { useLabExperiment } from '../hooks/useLabExperiment';
import { LabRunControls } from './LabRunControls';

const lab = {
  models: ['A', 'B', 'C'],
  setModels: vi.fn(),
  file: null,
  error: '',
  phase: 'ready',
  active: -1,
  scores: [null, null, null],
  guardrail: true,
  setGuardrail: vi.fn(),
  requestRate: 25,
  setRequestRate: vi.fn(),
  accept: vi.fn(),
  start: vi.fn(),
  reset: vi.fn(),
} as unknown as ReturnType<typeof useLabExperiment>;

it('가드레일 아래에 초당 전송 횟수 슬라이더(1~100, 1단위)를 둔다', () => {
  const html = renderToStaticMarkup(
    <LabRunControls lab={lab} onReport={vi.fn()} onReset={vi.fn()} />,
  );
  expect(html.indexOf('전송 횟수')).toBeGreaterThan(html.indexOf('가드레일'));
  expect(html).toContain('(초당 25회)');
  const slider = html.match(/<[^>]+role="slider"[^>]*>/)?.[0];
  expect(slider).toContain('aria-valuemin="1"');
  expect(slider).toContain('aria-valuemax="100"');
  expect(slider).toContain('aria-labelledby="lab-request-rate"');
  // aria-valuenow는 하이드레이션 뒤에 붙는다. 서버 HTML에서는 채운 막대 위치로 값을 확인한다.
  const right = ((100 - 25) / (100 - 1)) * 100;
  expect(html).toContain(`left:0%;right:${right}%`);
});

it('전송 횟수 슬라이더 아래에 10회 단위 눈금을 그린다', () => {
  const html = renderToStaticMarkup(
    <LabRunControls lab={lab} onReport={vi.fn()} onReset={vi.fn()} />,
  );
  const scale = html.match(/data-rate-ticks[^]*?<\/ol>/)?.[0] ?? '';
  const labels = [...scale.matchAll(/<span[^>]*>(\d+)<\/span>/g)].map(
    (m) => m[1],
  );
  expect(labels).toEqual([
    '1',
    '10',
    '20',
    '30',
    '40',
    '50',
    '60',
    '70',
    '80',
    '90',
    '100',
  ]);
});
