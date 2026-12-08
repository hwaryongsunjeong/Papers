'use client';

import { useLoginState } from '../hooks/useLoginState';
import { LoginForm } from './LoginForm';
export function Login(props: Parameters<typeof useLoginState>[0]) {
 const model = useLoginState(props);
 return (
    <LoginForm {...model} />
  );
}

