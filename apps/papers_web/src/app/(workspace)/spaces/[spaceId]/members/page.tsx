import { Members } from '@/features/members/components/Members';
import { spaceProps, type SpacePageProps } from '../routeProps';
export default async function Page(props: SpacePageProps) {
  const { space, base, query } = await spaceProps(props);

  return (
    <Members
      key={query.invite || 'list'}
      space={space}
      base={base}
      invite={query.invite === '1'}
    />
  );
}
