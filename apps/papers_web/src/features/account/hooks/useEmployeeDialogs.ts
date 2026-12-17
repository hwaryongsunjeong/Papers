'use client';
import { useRef, useState } from 'react';
import type { useEmployeeDirectory, Employee } from './useEmployeeDirectory';
import { IdentityApiError } from '@/features/auth/api/identity-v2';
export function useEmployeeDialogs(
  directory: ReturnType<typeof useEmployeeDirectory>,
) {
  const [creating, changeCreating] = useState(false);
  const [reset, changeReset] = useState<Employee | null>(null);
  const [result, setResult] = useState<{
    name: string;
    password: string | null;
  } | null>(null);
  const [error, setError] = useState('');
  const [copied, setCopied] = useState(false);
  const [busy, setBusy] = useState(false);
  const inFlight = useRef(false);
  const attempt = useRef<{ fingerprint: string; key: string } | null>(null);
  const setCreating = (value: boolean) => {
    if (!inFlight.current) changeCreating(value);
  };
  const setReset = (value: Employee | null) => {
    if (!inFlight.current) changeReset(value);
  };
  const submit = async (employee: Employee, operation: 'create' | 'reset') => {
    if (inFlight.current || !directory.allowed) return;
    inFlight.current = true;
    setBusy(true);
    setError('');
    // Keep the key after an uncertain response, including closing and reopening the dialog.
    const fingerprint = JSON.stringify(
      operation === 'create'
        ? [
            operation,
            employee.name.trim(),
            employee.loginId.trim().toLowerCase(),
            employee.role,
            employee.department,
          ]
        : [operation, employee.id],
    );
    if (attempt.current?.fingerprint !== fingerprint)
      attempt.current = { fingerprint, key: crypto.randomUUID() };
    try {
      const password = await (
        operation === 'create' ? directory.create : directory.resetPassword
      )(employee, attempt.current.key);
      attempt.current = null;
      changeCreating(false);
      changeReset(null);
      setResult({ name: employee.name, password });
      setCopied(false);
    } catch (error) {
      if (
        error instanceof IdentityApiError &&
        error.status >= 400 &&
        error.status < 500
      )
        attempt.current = null;
      setError(
        error instanceof Error
          ? error.message
          : '처리하지 못했어요. 다시 시도해 주세요.',
      );
    } finally {
      inFlight.current = false;
      setBusy(false);
    }
  };
  return {
    directory,
    creating,
    setCreating,
    reset,
    setReset,
    result,
    setResult,
    error,
    setError,
    copied,
    setCopied,
    busy,
    submit,
  };
}
export type EmployeeDialogsState = ReturnType<typeof useEmployeeDialogs>;
