export type SpacePageProps<T = object> = {
  params: Promise<{ spaceId: string } & T>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
};
export async function spaceProps<T>(props: SpacePageProps<T>) {
  const { spaceId: space, ...segments } = await props.params;
  const query = Object.fromEntries(
    Object.entries(await props.searchParams).filter(
      (p): p is [string, string] => typeof p[1] === 'string',
    ),
  );
  return {
    space,
    base: '/spaces/' + encodeURIComponent(space),
    query,
    segments,
  };
}
