'use client';

export const names = [
  '이승열',
  '라온 관리자',
  '김도윤',
  '정하린',
  '박지우',
  '안지호',
  '이세준',
  '정유나',
  '김민재',
];
export const emails = [
  'seungyeol',
  'admin',
  'doyun',
  'harin',
  'jiwoo',
  'jiho',
  'sejun',
  'yuna',
  'minjae',
];
export const jobs = [
  '대표 · PD',
  '계정 · 권한 관리',
  '클라이언트 개발 리드',
  '라이브 운영 리드',
  '아트 리드',
  '클라이언트 개발',
  'QA',
  '커뮤니티 매니저',
  '서버 개발',
];
export const activity = [
  '방금 · 11월 4주차 주간 보고 수정',
  '3일 전 · 안지호 초대',
  '2시간 전 · 서버 점검 공지 개선 보고 반려',
  '1시간 전 · 겨울 업데이트 성과 보고 저장',
  '어제 · 시즌 배너 리뷰 확정',
  '2시간 전 · 로딩 시간 최적화 개선 보고 제출',
  '어제 · 11/29 일간 보고 저장',
  '어제 · 유저 반응 보고서 읽음',
  '2일 전 · 서버 점검 공지 개선 보고 작성',
];
export const presence = [
  '활동 중',
  '오프라인',
  '활동 중',
  '자리 비움',
  '활동 중',
  '활동 중',
  '활동 중',
  '오프라인',
  '자리 비움',
];
export const roles = ['전체', '관리자', '임원', '팀장', '직원'];
export const seed = names.map((name, i) => ({
  name,
  email: emails[i] + '@raongames.io',
  role: [
    '임원',
    '관리자',
    '팀장',
    '팀장',
    '팀장',
    '직원',
    '직원',
    '직원',
    '직원',
  ][i],
}));
