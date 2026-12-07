import { Library } from '@/features/catalog/components/Library';
import { spaceProps, type SpacePageProps } from '../routeProps';
export default async function Page(props: SpacePageProps) {
  const { space, base, query } = await spaceProps(props);

  return (
    <Library
      space={space}
      base={base}
      kind="templates"
      initialQuery={query.q || ''}
    />
  );
}
