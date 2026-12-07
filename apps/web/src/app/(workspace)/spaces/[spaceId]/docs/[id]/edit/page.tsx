import { redirect } from 'next/navigation';
import { Documents } from '@/features/documents/components/Documents';
import { spaceProps, type SpacePageProps } from '../../../routeProps';
export default async function Page(props: SpacePageProps<{ id: string }>) {
  const { space, base, query, segments } = await spaceProps(props);
  if (segments.id === 'new' && !/^[0-9a-f]{8}-[0-9a-f-]{27}$/i.test(space))
    redirect(
      base +
        '/docs/' +
        crypto.randomUUID() +
        '/edit?' +
        new URLSearchParams(query),
    );
  return (
    <Documents space={space} base={base} id={segments.id} edit params={query} />
  );
}
