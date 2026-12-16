import type { Course, Lesson, Question } from '@/data/types';

/** 섹션을 펼친 수업 목록(수업 순서) */
export function lessonsOf(course: Course): Lesson[] {
  return course.sections.flatMap((section) => section.lessons);
}

export function findLesson(course: Course, id: string) {
  return lessonsOf(course).find((lesson) => lesson.id === id);
}

/** 수업이 들어 있는 섹션 */
export function sectionOf(course: Course, lessonId: string) {
  return course.sections.find((section) =>
    section.lessons.some((lesson) => lesson.id === lessonId),
  );
}

export function videoCount(course: Course) {
  return lessonsOf(course).filter((lesson) => lesson.kind === 'video').length;
}

export function quizCount(course: Course) {
  return lessonsOf(course).filter((lesson) => lesson.kind === 'quiz').length;
}

export function neighbors(course: Course, id: string) {
  const lessons = lessonsOf(course);
  const index = lessons.findIndex((lesson) => lesson.id === id);
  return {
    prev: index > 0 ? lessons[index - 1] : null,
    next: index >= 0 && index < lessons.length - 1 ? lessons[index + 1] : null,
  };
}

export function lessonHref(courseId: string, lesson: Lesson) {
  return `/courses/${courseId}/${lesson.kind === 'video' ? 'videos' : 'quizzes'}/${lesson.id}`;
}

/** 완료한 수업 비율(정수 내림 %). 강좌에 없는 id는 세지 않는다. */
export function courseProgress(course: Course, completed: string[]) {
  const lessons = lessonsOf(course);
  if (!lessons.length) return 0;
  const done = lessons.filter((lesson) => completed.includes(lesson.id)).length;
  return Math.floor((done / lessons.length) * 100);
}

/** 퀴즈 수업의 문항 수 합 */
export function questionCount(course: Course) {
  return lessonsOf(course).reduce(
    (sum, lesson) =>
      sum + (lesson.kind === 'quiz' ? lesson.questions.length : 0),
    0,
  );
}

/** 영상 수업 길이의 합(초) */
export function totalDuration(course: Course) {
  return lessonsOf(course).reduce(
    (sum, lesson) => sum + (lesson.kind === 'video' ? lesson.seconds : 0),
    0,
  );
}

export function formatDuration(seconds: number) {
  const h = Math.floor(seconds / 3600);
  const m = Math.floor((seconds % 3600) / 60);
  const s = seconds % 60;
  if (h) return m ? `${h}시간 ${m}분` : `${h}시간`;
  if (m) return s ? `${m}분 ${s}초` : `${m}분`;
  return `${s}초`;
}

/** 영상 플레이어용 mm:ss */
export function clock(seconds: number) {
  const m = Math.floor(seconds / 60);
  const s = Math.floor(seconds % 60);
  return `${m}:${String(s).padStart(2, '0')}`;
}

/** 점수는 정답 수 ÷ 문항 수 × 100의 정수(LMS API README). 고르지 않은 문항은 오답이다. */
export function gradeQuiz(questions: Question[], answers: (number | null)[]) {
  const correct = questions.filter((q, i) => answers[i] === q.answer).length;
  const total = questions.length;
  return {
    correct,
    total,
    score: total ? Math.round((correct / total) * 100) : 0,
  };
}
