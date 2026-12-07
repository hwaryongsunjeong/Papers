import { Omok } from '@/features/assistant/components/Omok';
import { spaceProps, type SpacePageProps } from '../routeProps';
export default async function Page(props: SpacePageProps) {
  const { space, base, query } = await spaceProps(props);

  return <Omok loading={query.state === 'loading'} space={space} base={base} />;
}
