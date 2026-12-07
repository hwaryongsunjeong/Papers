'use client';
import { createContext, useContext, useState, type ReactNode } from 'react';
type SignupDraft = {
  name: string;
  email: string;
  password: string;
  emailVerificationId: string;
};
type SignupForm = {
  name: string;
  email: string;
  password: string;
  confirm: string;
  agreements: boolean[];
};
const Context = createContext<{
  draft: SignupDraft | null;
  setDraft: (draft: SignupDraft | null) => void;
  form: SignupForm | null;
  setForm: (form: SignupForm | null) => void;
} | null>(null);
// Passwords stay in React memory for the two-step form; never browser storage.
export function SignupDraftProvider({ children }: { children: ReactNode }) {
  const [draft, setDraft] = useState<SignupDraft | null>(null);
  const [form, setForm] = useState<SignupForm | null>(null);
  return (
    <Context.Provider value={{ draft, setDraft, form, setForm }}>
      {children}
    </Context.Provider>
  );
}
export function useSignupDraft() {
  const value = useContext(Context);
  if (!value) throw new Error('SignupDraftProvider required');
  return value;
}
