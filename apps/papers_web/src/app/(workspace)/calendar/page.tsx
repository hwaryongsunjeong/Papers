import { CalendarPage } from '@/features/home/components/CalendarPage';
export default async function Page({
  searchParams,
}: {
  searchParams: Promise<{ date?: string; preview?: string }>;
}) {
  const query = await searchParams;
  return (
    <CalendarPage initialDate={query.date} sample={query.preview === '1'} />
  );
}
