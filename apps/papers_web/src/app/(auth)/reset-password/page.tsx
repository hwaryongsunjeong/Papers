import { AccountFlow } from '@/features/auth/components/AccountFlow';
export default async function Page({
  searchParams,
}: {
  searchParams: Promise<{ token?: string }>;
}) {
  return <AccountFlow kind="reset" token={(await searchParams).token} />;
}
