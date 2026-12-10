import { notFound } from 'next/navigation';
import { WorkNotePage } from '@/features/work-notes/components/WorkNotePage';
import { findWorkNote, workNotes } from '@/features/work-notes/utils/notes';

export function generateStaticParams() {
  return workNotes.map(({ slug }) => ({ slug }));
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const note = findWorkNote((await params).slug);
  return {
    title: note ? `${note.title} | Papers 업무 노트` : '업무 노트 | Papers',
  };
}

export default async function Page({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const note = findWorkNote((await params).slug);
  if (!note) notFound();
  return <WorkNotePage key={note.slug} note={note} />;
}
