export const boardReference: Record<
  string,
  {
    summary: string;
    priority: string;
    label: string;
    tone: string;
    members: string[];
    note: string;
    hint?: string;
  }
> = {
  '11월 4주차 주간 보고': {
    summary: '이번 주 라이브 이슈와 다음 주 계획 정리',
    priority: '높음',
    label: '주간 보고',
    tone: 'weekly',
    members: ['이', '정'],
    note: '12분 전 저장',
    hint: '주간 보고 #48',
  },
  '겨울 업데이트 성과 보고': {
    summary: '이벤트 참여율과 Steam 리뷰 반응을 함께 정리',
    priority: '보통',
    label: '성과 보고',
    tone: 'performance',
    members: ['정', '김', '안'],
    note: '1시간 전 저장',
  },
  '11/30 일간 보고': {
    summary: '오늘 처리한 업무와 내일 계획',
    priority: '낮음',
    label: '일간 보고',
    tone: 'daily',
    members: ['이'],
    note: '어제 저장',
    hint: '일간 보고 #212',
  },
  '로딩 시간 최적화 개선 보고': {
    summary: '첫 화면 로딩 개선 결과와 남은 과제',
    priority: '높음',
    label: '개선 보고',
    tone: 'improvement',
    members: ['안', '김'],
    note: '리뷰어 팀장 · 2시간 전',
  },
  '10월 성과 보고': {
    summary: '월간 KPI와 주요 이벤트 결과 요약',
    priority: '보통',
    label: '성과 보고',
    tone: 'performance',
    members: ['정', '이'],
    note: '리뷰어 임원 · 어제',
  },
  '테트리스RPG 유저 반응 · 11월 4주': {
    summary: '추천/비추천과 속성별 감정 요약 — 자동 생성',
    priority: '보통',
    label: '유저 반응 모니터링',
    tone: 'reaction',
    members: ['이'],
    note: '읽음 5/8',
  },
  '11월 3주차 주간 보고': {
    summary: '팀장 승인 완료 · 참조자 2명에게 전달',
    priority: '낮음',
    label: '주간 보고',
    tone: 'weekly',
    members: ['이', '정'],
    note: '읽음 2/2',
    hint: '주간 보고 #47',
  },
  '서버 점검 공지 개선 보고': {
    summary: '점검 안내 문구와 노출 시점 개선안',
    priority: '보통',
    label: '개선 보고',
    tone: 'improvement',
    members: ['김'],
    note: '리뷰어 팀장',
  },
};
