import { redirect } from 'next/navigation';

// 메인 화면은 다음 단계에서 만든다. 지금은 강좌 목록으로 보낸다.
export default function Home() {
  redirect('/courses');
}
