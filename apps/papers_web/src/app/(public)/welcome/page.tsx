import { Welcome } from '@/features/marketing/components/Welcome';
export const metadata = {
  title: 'Papers — 팀의 생각이 다음 행동이 되는 곳',
  description: '문서 작성, 검토, 공유를 연결하는 팀 협업 플랫폼 Papers.',
};
export default function Page() {
  return <Welcome />;
}
