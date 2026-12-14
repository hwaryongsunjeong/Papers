export type Level = '입문' | '초급' | '중급';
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
};

export type Lesson = VideoLesson | QuizLesson;

export type Review = {
  author: string;
  rating: number;
  date: string;
  text: string;
};

/** 천재교육 데이터셋처럼 영상 강좌와 퀴즈 강좌를 따로 둔다 */
export type CourseKind = 'video' | 'quiz';

export type Course = {
  id: string;
  kind: CourseKind;
  /**
   * 짝을 이루는 강좌 id(영상 ↔ 퀴즈).
   * DEFAULT: 데이터셋에 둘을 잇는 공통 필드가 없어 운영자가 정한 값으로 둔다.
   */
  related: string;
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
  sections: { title: string; lessons: Lesson[] }[];
  reviews: Review[];
};
