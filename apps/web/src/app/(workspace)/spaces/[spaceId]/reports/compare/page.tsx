import { Reports } from '@/features/reports/components/Reports';
import { spaceProps, type SpacePageProps } from '../../routeProps';
export default async function Page(props: SpacePageProps) {
  const { space, base, query } = await spaceProps(props);

  return <Reports space={space} base={base} id="compare" params={query} />;
}
