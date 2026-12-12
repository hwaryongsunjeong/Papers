import { redirect } from 'next/navigation';

// 예전 학습 로그 주소는 서비스팀 로그 메뉴로 옮겼다.
export default function LearningDashboard() {
  redirect('/departments/service/learning-logs/students');
}
