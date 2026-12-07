import { notFound } from 'next/navigation';
import { Reports } from '@/features/reports/components/Reports';
import { spaceProps, type SpacePageProps } from '../../routeProps';
export default async function Page(props: SpacePageProps<{ week: string }>) {
  const { space, base, query, segments } = await spaceProps(props);
  if (!/^week[1-4]$/.test(segments.week)) notFound();
  return (
    <Reports
      key={query.export || 'report'}
      space={space}
      base={base}
      id={segments.week}
      params={query}
    />
  );
}
