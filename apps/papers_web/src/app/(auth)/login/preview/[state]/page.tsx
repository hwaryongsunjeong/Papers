import { notFound } from 'next/navigation';
import { Login } from '@/features/auth/components/Login';
export default async function Page({
  params,
}: {
  params: Promise<{ state: string }>;
}) {
  const { state } = await params;
  if (state !== 'invalid' && state !== 'loading' && state !== 'server')
    notFound();
  return <Login preview={state} />;
}
