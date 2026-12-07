import { AccountFlow } from '@/features/auth/components/AccountFlow';
export default async function Page({
  params,
}: {
  params: Promise<{ token: string }>;
}) {
  return <AccountFlow kind="invite" token={(await params).token} />;
}
