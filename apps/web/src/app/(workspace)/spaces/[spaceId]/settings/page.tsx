import { SettingsEntry } from '@/features/account/components/SettingsEntry';
import { spaceProps, type SpacePageProps } from '../routeProps';
export default async function Page(props: SpacePageProps) {
  const { space } = await spaceProps(props);

  return <SettingsEntry space={space} />;
}
