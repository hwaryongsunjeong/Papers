/** 우측 레일에서 패널로 여는 도구 */
export type ToolId = 'notifications' | 'calendar' | 'chat';

export const toolLabels: Record<ToolId, string> = {
  notifications: '알림',
  calendar: '캘린더',
  chat: '오목이 AI 챗봇',
};

/**
 * tool은 패널에 그릴 내용, open은 패널이 나와 있는지다.
 * 닫힐 때는 open만 false로 바꿔 미끄러져 들어가는 동안 내용을 유지하고,
 * 애니메이션이 끝나면(exited) tool을 비운다.
 */
export type ToolPanelState = { tool: ToolId | null; open: boolean };

export type ToolPanelAction =
  | { type: 'toggle'; tool: ToolId }
  | { type: 'open'; tool: ToolId }
  | { type: 'close' }
  | { type: 'exited' };

export const closedToolPanel: ToolPanelState = { tool: null, open: false };

export function toolPanelReducer(
  state: ToolPanelState,
  action: ToolPanelAction,
): ToolPanelState {
  switch (action.type) {
    case 'toggle':
      if (state.open && state.tool === action.tool)
        return { ...state, open: false };
      return { tool: action.tool, open: true };
    case 'open':
      if (state.open && state.tool === action.tool) return state;
      return { tool: action.tool, open: true };
    case 'close':
      return state.open ? { ...state, open: false } : state;
    case 'exited':
      return state.open ? state : closedToolPanel;
  }
}
