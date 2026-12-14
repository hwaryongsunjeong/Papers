/**
 * 강좌 로그(과목 분석) 화면의 데이터 모양.
 * Document가 LMS 이벤트 사본으로 집계해 줄 값을 가정한다. 계약은 설계 메모
 * tracks/fullstack/docs/design/2026-12-11-course-analysis-dashboard.md 의 결정 필요 ②·③ 뒤에 정한다.
 */
export type CourseCategory = '수학' | '영어' | '과학' | '코딩' | '국어';
export type CourseLevel = '입문' | '초급' | '중급';

/** 후기 분석 항목. DEFAULT: 설계 메모 §3의 고정 6개 */
export type Aspect =
  'pace' | 'length' | 'example' | 'quiz' | 'delivery' | 'quality';
export type Polarity = 'positive' | 'negative';

export type Mention = {
  aspect: Aspect;
  polarity: Polarity;
  /** 후기 원문에 그대로 들어 있는 표현 */
  keyword: string;
  /** 후기가 특정 수업을 가리킬 때 */
  lessonId?: string;
};

export type Review = {
  id: string;
  rating: 1 | 2 | 3 | 4 | 5;
  text: string;
  /** 작성자가 완강했는지 */
  completed: boolean;
  date: string;
  mentions: Mention[];
};

export type Lesson = {
  id: string;
  kind: 'video' | 'quiz';
  /** 화면에 쓰는 짧은 이름: 1강, 퀴즈 1 */
  short: string;
  title: string;
  /** 영상: 시작한 학생 수 · 퀴즈: 연 학생 수 */
  started: number;
  /** 영상: 90% 이상 본 학생 수 · 퀴즈: 제출한 학생 수 */
  finished: number;
  seconds?: number;
};

/** 영상 30초 구간 하나 */
export type WatchBin = { viewers: number; leaves: number; rewinds: number };
export type VideoLog = { lessonId: string; bins: WatchBin[] };

export type QuizItem = {
  quizId: string;
  quizShort: string;
  no: number;
  prompt: string;
  choices: string[];
  answer: number;
  /** 보기별 선택 수 */
  picks: number[];
  /** 이 문항의 개념을 가르친 영상 구간 */
  concept: { lessonId: string; at: number; label: string };
};

export type Improvement = {
  id: string;
  date: string;
  lessonId?: string;
  action: string;
  author: string;
  status: '완료' | '예정';
  effect?: { label: string; before: number; after: number; unit: string }[];
};

/**
 * 영상 강좌와 짝을 이루는 퀴즈 강좌. 천재교육 데이터셋처럼 영상·퀴즈 강좌가 따로 있다.
 * DEFAULT: 데이터셋에 둘을 잇는 공통 필드가 없어 짝과 문항↔영상 구간 연결은 운영자가 정한 값(더미)이다.
 */
export type QuizCourse = { id: string; title: string; quizzes: Lesson[] };

export type CourseLog = {
  id: string;
  title: string;
  category: CourseCategory;
  level: CourseLevel;
  instructor: string;
  /** 기간 안에 수강을 시작한 학생 수 */
  started: number;
  completed: number;
  /** 영상 수업 */
  lessons: Lesson[];
  videos: VideoLog[];
  quizCourse: QuizCourse;
  quiz: QuizItem[];
  reviews: Review[];
  improvements: Improvement[];
};
