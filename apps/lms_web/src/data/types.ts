export type Level = '초급' | '중급' | '고급';
export type Category = '수학' | '영어' | '과학' | '코딩' | '국어' | '사회';

export type Question = {
  id: string;
  prompt: string;
  choices: string[];
  /** 정답 보기의 0부터 시작하는 번호 */
  answer: number;
  explanation: string;
};

export type VideoLesson = {
  kind: 'video';
  id: string;
  title: string;
  /** 영상 길이(초) */
  seconds: number;
  summary: string;
};

export type QuizLesson = {
  kind: 'quiz';
  id: string;
  title: string;
  questions: Question[];
  questionCount?: number;
};

export type Lesson = VideoLesson | QuizLesson;

export type Review = {
  author: string;
  rating: number;
  date: string;
  text: string;
};

/** 섹션: 영상 여러 개 뒤 마지막에 퀴즈 1개 (lms.section · lms.content) */
export type Section = {
  id: string;
  title: string;
  lessons: Lesson[];
};

export type Course = {
  id: string;
  title: string;
  subtitle: string;
  category: Category;
  grade: string;
  level: Level;
  instructor: { name: string; intro: string };
  rating: number;
  reviewCount: number;
  students: number;
  updatedAt: string;
  tags: string[];
  /** 썸네일 그라데이션 키(더미 이미지) */
  theme: 'indigo' | 'coral' | 'mint' | 'amber' | 'sky' | 'plum';
  badge?: '인기' | '신규' | '추천';
  description: string[];
  goals: string[];
  audience: string[];
  sections: Section[];
  reviews: Review[];
};
