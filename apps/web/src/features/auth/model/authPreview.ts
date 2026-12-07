import { useSyncExternalStore } from 'react';

const key = 'pb-signup-preview';
const subscribe = (listener: () => void) => {
  window.addEventListener('pb-auth-preview', listener);
  return () => window.removeEventListener('pb-auth-preview', listener);
};
const snapshot = () => {
  try {
    return sessionStorage.getItem(key);
  } catch {
    return null;
  }
};
type SignupPreview = { name: string; email: string; agreements: boolean[] };
const fallback: SignupPreview = {
  name: '',
  email: '',
  agreements: [false, false],
};

export function useSignupPreview(): SignupPreview {
  const raw = useSyncExternalStore(subscribe, snapshot, () => null);
  try {
    const data = JSON.parse(raw ?? 'null');
    return data &&
      typeof data.name === 'string' &&
      typeof data.email === 'string'
      ? {
          name: data.name,
          email: data.email,
          agreements:
            Array.isArray(data.agreements) && data.agreements.length >= 2
              ? data.agreements.slice(0, 2).map(Boolean)
              : fallback.agreements,
        }
      : fallback;
  } catch {
    return fallback;
  }
}

// Only the non-secret draft survives changing the email address. Passwords do not.
export function rememberSignupPreview({
  name,
  email,
  agreements,
}: SignupPreview) {
  sessionStorage.setItem(key, JSON.stringify({ name, email, agreements }));
  window.dispatchEvent(new Event('pb-auth-preview'));
}

export function clearSignupPreview() {
  try {
    sessionStorage.removeItem(key);
    window.dispatchEvent(new Event('pb-auth-preview'));
  } catch {
    // Account creation has already succeeded; storage cleanup must not undo it.
  }
}
