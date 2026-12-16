import { LearningContent } from '@/components/LearningContent';
export default async function Page({
  params,
}: {
  params: Promise<{ id: string; qid: string }>;
}) {
  const p = await params;
  return <LearningContent trackId={p.id} contentId={p.qid} kind="quiz" />;
}
