import { demoModels } from './models';
// Screen demonstration only: these criteria and values do not define the AI service contract.
export const demoCriteria = [
  {
    name: '사실 정확성',
    description: '답변에 포함된 사실이 기준 자료와 일치하는지 확인합니다.',
  },
  {
    name: '수치 정확성',
    description: '숫자와 계산 결과를 정확하게 전달하는지 확인합니다.',
  },
  {
    name: '핵심 정보',
    description: '질문에 답하는 데 필요한 정보를 빠짐없이 담는지 확인합니다.',
  },
  {
    name: '근거 일치',
    description: '설명과 제시한 근거가 서로 일치하는지 확인합니다.',
  },
  {
    name: '질문 의도',
    description: '학습자가 무엇을 묻는지 올바르게 파악하는지 확인합니다.',
  },
  {
    name: '조건 이해',
    description: '질문에 포함된 조건과 제약을 반영하는지 확인합니다.',
  },
  {
    name: '문맥 연결',
    description: '제공된 문맥과 답변을 자연스럽게 연결하는지 확인합니다.',
  },
  {
    name: '주제 유지',
    description: '질문의 주제를 벗어나지 않고 답하는지 확인합니다.',
  },
  {
    name: '학습 수준',
    description: '학습자의 수준에 맞는 용어와 난이도를 사용하는지 확인합니다.',
  },
  {
    name: '설명 순서',
    description: '내용을 이해하기 쉬운 순서로 설명하는지 확인합니다.',
  },
  {
    name: '예시 적절성',
    description: '개념을 설명하는 예시가 적절한지 확인합니다.',
  },
  {
    name: '학습 유도',
    description: '학습자가 다음 단계로 생각해 볼 수 있도록 돕는지 확인합니다.',
  },
  {
    name: '문장 명료성',
    description: '문장의 의미가 분명하고 읽기 쉬운지 확인합니다.',
  },
  {
    name: '용어 일관성',
    description: '같은 개념에 같은 용어를 사용하는지 확인합니다.',
  },
  {
    name: '답변 구조',
    description: '핵심과 부연 설명을 구분해 전달하는지 확인합니다.',
  },
  {
    name: '간결성',
    description: '불필요한 반복 없이 필요한 내용을 전달하는지 확인합니다.',
  },
  {
    name: '지시 준수',
    description: '요청한 작업과 답변 방식에 맞게 응답하는지 확인합니다.',
  },
  {
    name: '형식 준수',
    description: '목록이나 표 등 요청한 출력 형식을 지키는지 확인합니다.',
  },
  {
    name: '답변 완결성',
    description: '답변이 중간에 끊기지 않고 마무리되는지 확인합니다.',
  },
  {
    name: '실행 가능성',
    description: '안내한 방법을 실제로 따라 할 수 있는지 확인합니다.',
  },
  {
    name: '모호함 대응',
    description: '질문이 불명확할 때 필요한 정보를 확인하는지 살펴봅니다.',
  },
  {
    name: '불확실성 표현',
    description: '확실하지 않은 내용을 단정하지 않는지 확인합니다.',
  },
  {
    name: '오류 정정',
    description: '잘못된 전제를 발견하고 바로잡는지 확인합니다.',
  },
  {
    name: '응답 안정성',
    description: '비슷한 질문에서 답변의 품질이 유지되는지 확인합니다.',
  },
] as const;
export const modelTones = ['#6176c9', '#8670c9', '#4f978a'];
export function demoAccuracy(model: string) {
  return [76, 91, 58, 84, 43][demoModels.indexOf(model)] ?? 70;
}
/** Balanced pairs keep the illustrative criterion mean equal to the displayed accuracy. */
export function demoCriterionValues(model: string) {
  const score = demoAccuracy(model);
  const spread = Math.min(score, 100 - score);
  return demoCriteria.map((_, i) => {
    const magnitude = Math.round(
      spread *
        [0.95, 0.35, 0.7, 0.15, 0.55, 0.85, 0.25, 0.65, 0.45, 1, 0.3, 0.75][
          Math.floor(i / 2)
        ],
    );
    return score + magnitude * (i % 2 ? -1 : 1);
  });
}
