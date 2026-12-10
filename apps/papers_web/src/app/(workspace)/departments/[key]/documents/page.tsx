import { notFound, redirect } from 'next/navigation';
export default async function Page({
  params,
}: {
  params: Promise<{ key: string }>;
}) {
  const { key } = await params;
  if (key !== 'service' && key !== 'lab') notFound();
  redirect(`/departments/${key}/documents/templates`);
}
