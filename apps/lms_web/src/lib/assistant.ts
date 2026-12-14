import type { Course, Lesson } from '@/data/types';
import { findLesson, neighbors, sectionOf } from './course';

/** LMS 학습 도우미 페르소나 이름. 화면의 모든 표기는 이 상수만 쓴다. */
export const ASSISTANT_NAME = '바둑이';

// DEFAULT: 바둑이 모델(GPU Spot vLLM) API와 LMS 적용 방법은 아직 설계 필요다(기획서 v8).
//   그 전까지 지금 보는 수업 정보로 정해진 문장만 돌려주는 연습용 답변을 쓴다.
// 바둑이 대화는 저장하지 않는다(기획서 v8 [확정]). 화면 상태에만 둔다.

const has = (text: string, ...words: string[]) =>
  words.some((word) => text.includes(word));

/** 같은 섹션의 영상 제목들 */
function sectionVideos(course: Course, lessonId: string) {
  return (sectionOf(course, lessonId)?.lessons ?? [])
    .filter((lesson) => lesson.kind === 'video')
    .map((lesson) => `'${lesson.title}'`);
}

function current(course: Course, lessonId?: string): Lesson | undefined {
  return lessonId ? findLesson(course, lessonId) : undefined;
}

/** 대화창을 열면 바둑이가 먼저 건네는 말 */
export function greeting(course: Course, lessonId?: string) {
  const lesson = current(course, lessonId);
  if (!lesson)
    return `안녕! 나는 ${ASSISTANT_NAME}야. '${course.title}' 공부하다 막히면 언제든 물어봐.`;
  return lesson.kind === 'quiz'
    ? `'${lesson.title}' 푸는 중이구나! 정답은 바로 알려 주지 않지만, 힌트는 줄 수 있어.`
    : `'${lesson.title}' 보고 있구나! 헷갈리는 부분이 있으면 물어봐.`;
}

/** 입력창 위에 띄우는 추천 질문 */
export function suggestions(course: Course, lessonId?: string) {
  const lesson = current(course, lessonId);
  if (lesson?.kind === 'quiz')
    return ['힌트 줄래?', '어떤 영상을 다시 보면 돼?', '정답 알려 줘'];
  return ['이 영상 핵심만 요약해 줘', '다음에 뭘 들으면 돼?'];
}

/** 질문에 대한 연습용 답변 */
export function replyTo(question: string, course: Course, lessonId?: string) {
  const text = question.trim();
  const lesson = current(course, lessonId);

  if (has(text, '다음', '뭘 들', '뭐 들')) {
    const next = lesson && neighbors(course, lesson.id).next;
    if (lesson && !next)
      return '이게 이 강좌의 마지막 수업이야. 끝까지 왔네! 강좌 페이지에서 수강평을 남겨 줄래?';
    const target = next ?? course.sections[0]?.lessons[0];
    if (!target) return '아직 준비된 수업이 없어.';
    return `다음은 '${target.title}'${target.kind === 'quiz' ? ' 퀴즈' : ''}야. ${
      target.kind === 'quiz'
        ? '이 섹션에서 배운 걸 확인해 보자.'
        : '천천히 따라와 봐.'
    }`;
  }

  if (lesson?.kind === 'quiz') {
    const videos = sectionVideos(course, lesson.id).join(', ');
    if (has(text, '정답', '답 알려', '답이 뭐'))
      return `정답을 바로 알려 주면 실력이 늘지 않아. 이 퀴즈는 ${videos} 내용에서 나와. 해당 영상을 다시 보고 보기를 하나씩 지워 보자!`;
    return `힌트를 줄게. 이 퀴즈는 ${videos}에서 배운 개념을 물어봐. 문제에서 무엇을 묻는지 밑줄을 긋고, 영상에서 본 방법을 그대로 적용해 봐.`;
  }

  if (lesson?.kind === 'video') {
    if (has(text, '요약', '정리', '핵심'))
      return `'${lesson.title}' 핵심은 이거야. ${lesson.summary}`;
    return `좋은 질문이야! 지금은 연습용이라 자세한 답은 못 하지만, '${lesson.title}'의 핵심부터 다시 보자. ${lesson.summary}`;
  }

  return `좋은 질문이야! '${course.title}'의 수업을 하나 열면 그 수업에 맞춰 도와줄게.`;
}
