import { describe, expect, it } from 'vitest';
import type { Course } from '@/data/types';
import { ASSISTANT_NAME, greeting, replyTo, suggestions } from './assistant';

const course = {
  id: 'c1',
  title: '분수 강좌',
  sections: [
    {
      id: 'c1-s1',
      title: '1. 통분과 약분',
      lessons: [
        {
          kind: 'video',
          id: 'v1',
          title: '통분의 뜻',
          seconds: 600,
          summary: '같은 크기의 조각으로 맞추는 통분을 알아봐요.',
        },
        {
          kind: 'video',
          id: 'v2',
          title: '약분하기',
          seconds: 500,
          summary: '기약분수로 나타내요.',
        },
        {
          kind: 'quiz',
          id: 'q1',
          title: '통분 퀴즈',
          questions: [
            {
              id: '1',
              prompt: '1/2과 1/3의 공통분모는?',
              choices: ['2', '3', '5', '6', '12'],
              answer: 3,
              explanation: '',
            },
          ],
        },
      ],
    },
  ],
} as unknown as Course;

describe('바둑이 이름', () => {
  it('LMS 학습 도우미 이름은 바둑이다', () => {
    expect(ASSISTANT_NAME).toBe('바둑이');
  });
});

describe('추천 질문', () => {
  it('영상에서는 요약과 다음 수업을, 퀴즈에서는 힌트를 권한다', () => {
    expect(suggestions(course, 'v1').join(' ')).toMatch(/요약/);
    expect(suggestions(course, 'v1').join(' ')).toMatch(/다음/);
    expect(suggestions(course, 'q1').join(' ')).toMatch(/힌트/);
  });
});

describe('첫 인사', () => {
  it('지금 보는 수업 이름을 넣어 인사한다', () => {
    expect(greeting(course, 'v1')).toContain('통분의 뜻');
    expect(greeting(course, undefined)).toContain('분수 강좌');
  });
});

describe('답변', () => {
  it('영상에서 요약을 물으면 그 영상의 요약을 알려 준다', () => {
    expect(replyTo('핵심만 요약해 줘', course, 'v1')).toContain(
      '같은 크기의 조각으로 맞추는 통분을 알아봐요.',
    );
  });

  it('다음 수업을 물으면 순서상 다음 수업을 알려 준다', () => {
    expect(replyTo('다음에 뭘 들으면 돼?', course, 'v1')).toContain('약분하기');
    expect(replyTo('다음 수업은?', course, 'q1')).toMatch(/마지막/);
  });

  it('퀴즈에서 정답을 물어도 정답 보기는 말하지 않고 같은 섹션 영상을 권한다', () => {
    const reply = replyTo('1번 정답 알려 줘', course, 'q1');
    expect(reply).not.toContain("'6'");
    expect(reply).toContain('통분의 뜻');
    expect(reply).toContain('약분하기');
  });

  it('퀴즈에서 힌트를 물으면 같은 섹션 영상을 권한다', () => {
    expect(replyTo('힌트 줄래?', course, 'q1')).toContain('통분의 뜻');
  });

  it('알아듣지 못한 질문에도 지금 수업을 짚어 답한다', () => {
    expect(replyTo('오늘 날씨 어때?', course, 'v2')).toContain('약분하기');
  });
});
