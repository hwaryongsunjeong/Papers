import { create } from 'zustand';

export type ToastTone = 'info' | 'success' | 'error';
export type Toast = { id: string; tone: ToastTone; message: string };

type ToastState = {
  toasts: Toast[];
  push: (toast: Omit<Toast, 'id'>) => string;
  dismiss: (id: string) => void;
};

let seq = 0;

/** 앱 전역 토스트. 화면 어디서든 push하고 `Toaster`가 보여 준다. */
export const useToastStore = create<ToastState>((set) => ({
  toasts: [],
  push: (toast) => {
    const id = 'toast-' + ++seq;
    set((state) => ({ toasts: [...state.toasts, { ...toast, id }] }));
    return id;
  },
  dismiss: (id) =>
    set((state) => ({ toasts: state.toasts.filter((t) => t.id !== id) })),
}));

export const toast = {
  info: (message: string) =>
    useToastStore.getState().push({ tone: 'info', message }),
  success: (message: string) =>
    useToastStore.getState().push({ tone: 'success', message }),
  error: (message: string) =>
    useToastStore.getState().push({ tone: 'error', message }),
};
