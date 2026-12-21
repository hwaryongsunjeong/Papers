import type { Course, Lesson } from '@/data/types';
import { findLesson, neighbors, sectionOf } from './course';

/** LMS 학습 도우미 페르소나 이름. 화면의 모든 표기는 이 상수만 쓴다. */
export const ASSISTANT_NAME = '바둑이';

// 바둑이는 현재 수업과 질문에 따라 웹에서 목 응답만 생성한다.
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
    return ['힌트 줄래?', '어떤 영상을 다시 보면 돼?', '다음에 뭘 들으면 돼?'];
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
    const summary =
      course.id === 'js-basic'
        ? jsNotes[Number(lesson.id.split('-v')[1]) - 1]
        : lesson.summary;
    if (has(text, '요약', '정리', '핵심'))
      return summary || '이 수업의 요약은 준비 중이야.';
    return `지금은 수업 요약과 다음 수업을 안내할 수 있어. ‘${lesson.title}’부터 같이 볼까? ${summary ?? ''}`;
  }

  return `좋은 질문이야! '${course.title}'의 수업을 하나 열면 그 수업에 맞춰 도와줄게.`;
}

const jsNotes = [
  '식별자는 변수나 함수에 붙이는 이름이야. 이름은 숫자로 시작할 수 없어. 세미콜론은 문장의 끝을 표시해.',
  '숫자 1과 문자열 "1"을 비교해 봐. typeof로 타입을 확인하고, 비교 결과가 true인지 false인지 살펴보자.',
  '값을 할당하지 않은 변수는 undefined야. 값이 없다고 직접 표시할 때는 null을 쓰기도 해.',
  'Symbol은 고유한 값을 만들어. 같은 설명을 넣어 두 번 호출해도 결과는 서로 달라.',
  'let은 다시 할당할 수 있고 const는 다시 할당할 수 없어. const 배열에 요소를 추가하는 건 가능해.',
  '배열은 순서대로 값을 모아 둬. 첫 번째 요소의 인덱스는 0이야.',
  '객체는 키와 값을 묶어. user.name과 user["name"]이 같은 값을 읽는지 확인해 봐.',
  'if부터 순서대로 검사하고 처음 참인 분기를 실행해. 모두 거짓이면 else로 넘어가.',
  'switch는 case 값과 엄격하게 비교해. break를 빼면 다음 case의 코드도 이어서 실행될 수 있어.',
  'while은 조건부터 검사하고 do…while은 본문을 먼저 한 번 실행해.',
  'for…of는 반복 가능한 값의 요소를, for…in은 열거 가능한 문자열 키를 순회해.',
  '객체에 없는 속성을 읽으면 프로토타입을 따라 올라가며 찾아.',
  '없는 속성을 읽으면 undefined가 나와. 그 값에서 또 속성을 읽을 때는 오류가 날 수 있어.',
  'JSON.stringify로 객체를 문자열로 바꾸고 JSON.parse로 다시 읽을 수 있어. 함수 같은 값은 그대로 보존되지 않아.',
  '[...items]는 기존 배열의 요소를 펼쳐 새 배열을 만들어. 안쪽 객체는 여전히 같은 객체야.',
  'Array(3)은 빈 슬롯 3개를 만들고 Array.of(3)은 숫자 3 하나를 담아.',
  '배열의 길이가 n이면 마지막 요소는 인덱스 n-1에 있어.',
  '배열을 순회할 때 인덱스도 필요하면 entries()로 인덱스와 값을 함께 꺼내 봐.',
  'filter는 조건에 맞는 요소들을 모으고 find는 처음 찾은 요소 하나를 반환해.',
  'reduce는 누적값을 갱신해 결과 하나를 만들어. 합계를 낼 때는 초깃값 0부터 시작해 봐.',
  '함수를 정의하는 시점과 호출하는 시점을 구분해 봐. 함수 본문은 호출할 때 실행돼.',
  '화살표 함수는 식 하나를 바로 반환할 수 있어. 중괄호로 본문을 감싸면 명시적으로 return을 써야 해.',
  '함수 선언문은 선언 위치보다 앞에서 호출할 수 있어. return은 그 즉시 현재 함수 실행을 끝내.',
  '구조 분해로 필요한 값만 받고 나머지 매개변수로 여러 인자를 배열에 모을 수 있어.',
  '콜백은 다른 함수에 넘겨서 호출하도록 하는 함수야. 전달할 때 함수 이름 뒤에 괄호를 붙이는 경우와 비교해 봐.',
  '재귀 호출에는 멈추는 조건이 필요해. 호출할 때마다 그 조건에 가까워지는지 확인해 봐.',
  '일반 함수의 this는 호출 방식에 따라 달라지고 화살표 함수는 바깥 범위의 this를 사용해.',
];
