import { Documents } from '@/features/documents/components/Documents';
import { spaceProps, type SpacePageProps } from '../../routeProps';
export default async function Page(props: SpacePageProps<{ id: string }>) {
  const { space, base, query, segments } = await spaceProps(props);

  return (
    <Documents
      space={space}
      base={base}
      id={segments.id}
      edit={false}
      params={query}
    />
  );
}
