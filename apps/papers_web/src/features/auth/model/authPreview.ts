import { usePreviewRaw, writeRaw } from '@/lib/storage/preview-store';

const key = 'pb-signup-preview';
type SignupPreview = { name: string; email: string; agreements: boolean[] };
const fallback: SignupPreview = {
  name: '',
  email: '',
  agreements: [false, false],
};

export function useSignupPreview(): SignupPreview {
  const raw = usePreviewRaw(key);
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
  writeRaw(key, JSON.stringify({ name, email, agreements }));
}

export function clearSignupPreview() {
  // Account creation has already succeeded; storage cleanup must not undo it.
  writeRaw(key, null);
}
