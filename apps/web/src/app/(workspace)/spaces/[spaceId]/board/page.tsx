import { Board } from '@/features/board/components/Board';
import { spaceProps, type SpacePageProps } from '../routeProps';
export default async function Page(props: SpacePageProps) {
  const { space, base } = await spaceProps(props);

  return <Board space={space} base={base} />;
}
