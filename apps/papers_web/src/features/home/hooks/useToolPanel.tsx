'use client';
import { createContext, useContext, useReducer, type ReactNode } from 'react';
import {
  closedToolPanel,
  toolPanelReducer,
  type ToolId,
  type ToolPanelState,
} from '../utils/toolPanel';

export type ToolPanelModel = ToolPanelState & {
  /** 레일 버튼: 같은 도구면 닫고, 아니면 그 도구로 연다 */
  toggle: (tool: ToolId) => void;
  /** 화면 안의 버튼: 이미 열려 있어도 닫지 않는다 */
  show: (tool: ToolId) => void;
  close: () => void;
  /** 닫힘 애니메이션이 끝났을 때 패널이 부른다 */
  exited: () => void;
};

const ToolPanelContext = createContext<ToolPanelModel | null>(null);

/** 우측 도구 패널 상태. 레일과 화면 안의 버튼(예: 템플릿 배너)이 같은 패널을 연다. */
export function ToolPanelProvider({ children }: { children: ReactNode }) {
  const [state, dispatch] = useReducer(toolPanelReducer, closedToolPanel);
  const model: ToolPanelModel = {
    ...state,
    toggle: (tool) => dispatch({ type: 'toggle', tool }),
    show: (tool) => dispatch({ type: 'open', tool }),
    close: () => dispatch({ type: 'close' }),
    exited: () => dispatch({ type: 'exited' }),
  };
  return (
    <ToolPanelContext.Provider value={model}>
      {children}
    </ToolPanelContext.Provider>
  );
}

/** 앱 셸 밖(프로바이더 없음)에서는 null */
export function useToolPanel() {
  return useContext(ToolPanelContext);
}
