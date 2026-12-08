import { Login } from '@/features/auth/components/Login';
export default async function Page({
  searchParams,
}: {
  searchParams: Promise<{
    invite?: string;
    adminInvite?: string;
    reset?: string;
  }>;
}) {
  const query = await searchParams;
  return (
    <Login
      invitation={query.invite}
      adminInvitation={query.adminInvite}
      resetPreview={query.reset === 'preview'}
    />
  );
}
