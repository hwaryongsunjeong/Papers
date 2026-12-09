'use client';
import { useState } from 'react';
import type { useEmployeeDirectory, Employee } from './useEmployeeDirectory';
export function useEmployeeDialogs(
  directory: ReturnType<typeof useEmployeeDirectory>,
) {
  const [creating, setCreating] = useState(false);
  const [reset, setReset] = useState<Employee | null>(null);
  const [result, setResult] = useState<{
    name: string;
    password: string;
  } | null>(null);
  const [error, setError] = useState('');
  const [copied, setCopied] = useState(false);
  const finish = (name: string) => {
    const bytes = crypto.getRandomValues(new Uint32Array(2));
    setResult({
      name,
      password: `Pv!${bytes[0].toString(36)}${bytes[1].toString(36)}9a`,
    });
    setCopied(false);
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
    finish,
  };
}
export type EmployeeDialogsState = ReturnType<typeof useEmployeeDialogs>;
