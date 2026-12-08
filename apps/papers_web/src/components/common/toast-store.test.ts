import { beforeEach, expect, it } from 'vitest';
import { useToastStore } from './toast-store';

beforeEach(() => useToastStore.setState({ toasts: [] }));

it('토스트를 쌓고 id로 지운다', () => {
  const id = useToastStore.getState().push({ tone: 'error', message: '실패' });
  useToastStore.getState().push({ tone: 'success', message: '저장했어요' });
  expect(useToastStore.getState().toasts.map((t) => t.message)).toEqual([
    '실패',
    '저장했어요',
  ]);
  useToastStore.getState().dismiss(id);
  expect(useToastStore.getState().toasts).toHaveLength(1);
});
