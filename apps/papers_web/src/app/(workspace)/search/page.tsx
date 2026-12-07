import { Search } from '@/features/search/components/Discovery';
export default async function Page({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | undefined>>;
}) {
  const params = await searchParams;
  return (
    <Search
      key={JSON.stringify(params)}
      initial={params.q ?? ''}
      filters={params}
    />
  );
}
