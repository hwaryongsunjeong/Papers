import {
  Dashboard,
  type HomeState,
} from '@/features/home/components/Dashboard';
export default async function HomePreview({
  searchParams,
}: {
  searchParams: Promise<{ state?: string }>;
}) {
  const params = await searchParams;
  const state: HomeState =
    params.state === 'empty' || params.state === 'no-report'
      ? params.state
      : 'default';
  return <Dashboard sample state={state} />;
}
