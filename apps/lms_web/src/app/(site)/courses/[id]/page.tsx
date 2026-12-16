import type { Metadata } from 'next';
import { TrackDetail } from '@/components/TrackDetail';
export const metadata: Metadata = { title: '강좌 상세' };
export default async function CoursePage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  return <TrackDetail id={(await params).id} />;
}
