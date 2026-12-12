import { expect, it } from 'vitest';
import { closedToolPanel, toolPanelReducer } from './toolPanel';

it('닫힌 패널에서 도구를 누르면 그 도구로 열린다', () => {
  expect(
    toolPanelReducer(closedToolPanel, { type: 'toggle', tool: 'calendar' }),
  ).toEqual({ tool: 'calendar', open: true });
});

it('열린 도구를 다시 누르면 닫히고, 닫히는 동안 내용은 유지한다', () => {
  const open = { tool: 'chat', open: true } as const;
  expect(toolPanelReducer(open, { type: 'toggle', tool: 'chat' })).toEqual({
    tool: 'chat',
    open: false,
  });
});

it('열린 상태에서 다른 도구를 누르면 패널을 닫지 않고 내용만 바꾼다', () => {
  const open = { tool: 'notifications', open: true } as const;
  expect(toolPanelReducer(open, { type: 'toggle', tool: 'calendar' })).toEqual({
    tool: 'calendar',
    open: true,
  });
});

it('open은 같은 도구가 열려 있어도 닫지 않는다', () => {
  const open = { tool: 'chat', open: true } as const;
  expect(toolPanelReducer(open, { type: 'open', tool: 'chat' })).toBe(open);
});

it('닫힘 애니메이션이 끝나면 내용을 비운다', () => {
  const closing = { tool: 'calendar', open: false } as const;
  expect(toolPanelReducer(closing, { type: 'exited' })).toEqual(
    closedToolPanel,
  );
});

it('닫히는 도중 다시 열렸다면 끝난 닫힘 애니메이션이 내용을 비우지 않는다', () => {
  const reopened = { tool: 'calendar', open: true } as const;
  expect(toolPanelReducer(reopened, { type: 'exited' })).toBe(reopened);
});

it('이미 닫힌 패널을 닫아도 상태가 바뀌지 않는다', () => {
  expect(toolPanelReducer(closedToolPanel, { type: 'close' })).toBe(
    closedToolPanel,
  );
});
