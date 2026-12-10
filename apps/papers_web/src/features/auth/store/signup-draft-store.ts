import { create } from 'zustand';

export type SignupDraft = {
  name: string;
  email: string;
  password: string;
  emailVerificationId: string;
};
export type SignupForm = {
  name: string;
  email: string;
  password: string;
  confirm: string;
  agreements: boolean[];
};

type SignupDraftState = {
  draft: SignupDraft | null;
  setDraft: (draft: SignupDraft | null) => void;
  form: SignupForm | null;
  setForm: (form: SignupForm | null) => void;
};

/**
 * 가입 두 단계가 함께 쓰는 초안 (웹 기반 공사 2단계: Context → Zustand).
 * 비밀번호가 들어 있으므로 persist를 쓰지 않는다. 탭 메모리에만 있고 새로고침하면 사라진다.
 */
export const useSignupDraftStore = create<SignupDraftState>((set) => ({
  draft: null,
  setDraft: (draft) => set({ draft }),
  form: null,
  setForm: (form) => set({ form }),
}));

/** 기존 호출부 호환: { draft, setDraft, form, setForm } */
export function useSignupDraft() {
  return useSignupDraftStore();
}
