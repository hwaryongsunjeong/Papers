import { reusableBlocks } from '@/features/catalog/model/reusableBlocks';
import { templateCatalog } from '@/features/catalog/model/templateCatalog';
export { templateCatalog };
export const templates = templateCatalog.map((item) => item.name);
export const blocks = [
  '정보 패널',
  '노트 패널',
  '성공 패널',
  '경고 패널',
  '상태 라벨',
  '체크리스트',
  '결정 사항',
  '표',
  '2단 레이아웃',
  '펼치기',
  '인용',
  '코드 블록',
  ...reusableBlocks.map((item) => item.name),
];
export const blockGroups = [
  '패널',
  '패널',
  '패널',
  '패널',
  '작업·상태',
  '작업·상태',
  '작업·상태',
  '표·레이아웃',
  '표·레이아웃',
  '표·레이아웃',
  '텍스트',
  '텍스트',
  ...reusableBlocks.map((item) => item.group),
];
export const blockSamples = [
  '이번 주 배포는 12/1 점검 이후 진행돼요.',
  '출시 일정은 확정 전이라 변동될 수 있어요.',
  '겨울 이벤트 참여율이 목표를 넘었어요.',
  '결제 오류 핫픽스 전까지 결제 문의가 늘 수 있어요.',
  '진행 중　검토대기　완료　반려',
  '☑ 점검 공지 초안　☐ QA 2차 확인',
  '결정　시즌 패스 가격은 현행 유지',
  '항목　　담당　　상태',
  '문제 상황　　　　개선 결과',
  '상세 로그 보기',
  '저사양 기기에서 프레임이 많이 떨어져요.',
  '// 서버 점검 로그',
  ...reusableBlocks.map((item) => item.description),
];
export const people = ['이승열', '정하린', '김지훈', '안유진', '박서준'];
export const defaultBody = `1. 이번 주 요약
겨울 이벤트 2차를 예정대로 열었고 참여율이 목표보다 6%p 높았다. 로딩 시간 개선안은 검토 중이다.

2. 주요 진행 사항
항목 | 담당 | 상태 | 비고
겨울 이벤트 2차 오픈 | 정하린 | 완료 | 참여율 34%
로딩 시간 최적화 | 안지호 | 검토대기 | 첫 화면 4.1초 → 2.6초
결제 오류 핫픽스 | 김민재 | 완료 | 12/1 정기 점검 때 반영
신규 시즌 밸런스 테스트 | 이서준 | 진행 중 | QA 1차 완료, 2차 12/3

3. 이슈 및 리스크
Steam 추천 비율이 82%로 지난주보다 4%p 떨어졌다. 최적화와 버그 속성의 부정 리뷰가 늘었는데, 저사양 기기 프레임 저하와 결제 오류 언급이 많다. 핫픽스 반영 뒤 다음 주 반응을 다시 확인한다.

4. 다음 주 계획
/ 를 눌러 블록을 추가해 보세요.`;
export function load<T>(key: string, fallback: T): T {
  try {
    return (
      JSON.parse(sessionStorage.getItem('pb-ui-' + key) ?? 'null') ?? fallback
    );
  } catch {
    return fallback;
  }
}
export function save(key: string, value: unknown) {
  try {
    sessionStorage.setItem('pb-ui-' + key, JSON.stringify(value));
    return true;
  } catch {
    window.dispatchEvent(new Event('pb-save-error'));
    return false;
  }
}

export const improvementBody = `1. 문제 상황
업데이트 이후 첫 화면 로딩이 길어졌다는 유저 리뷰가 지난주보다 늘었다.

2. 개선 결과
첫 화면 진입 기준 평균 로딩 시간이 4.1초에서 2.6초로 줄었다.

측정 항목 | 개선 전 | 개선 후
첫 화면 진입 | 4.1초 | 2.6초
스테이지 로딩 | 3.2초 | 2.4초

3. 다음 계획
결제 오류 핫픽스를 12/1 정기 점검 때 반영한다.`;
export const improvementComments = [
  {
    id: 'sample-reviewer',
    author: '김도윤',
    role: '리뷰어',
    text: '첫 화면 4.1초 → 2.6초는 어떤 기기 기준인가요? 저사양 기준 수치도 함께 있으면 좋겠어요.',
  },
  {
    id: 'sample-author',
    author: '안지호',
    role: '작성자',
    text: '중급 기기 기준이에요. 저사양 수치는 오후에 추가할게요.',
  },
  {
    id: 'sample-cc',
    author: '정하린',
    role: '참조자',
    text: '결제 오류 핫픽스 일정, 12/1 점검 때 맞죠?',
  },
];

export const deliveredDocs = [
  {
    title: '겨울 이벤트 2차 성과 보고',
    author: '정하린',
    date: '11/26 15:20',
    body: '1. 이벤트 성과\n겨울 이벤트 참여율이 목표보다 6%p 높았다.\n\n2. 다음 목표\n패치 이후 참여율과 추천 비율을 비교한다.',
  },
  {
    title: '서버 점검 결과 보고',
    author: '이서준',
    date: '11/19 11:05',
    body: '1. 점검 결과\n서버 점검을 완료했다.\n\n2. 확인된 이슈\n점검 이후 로딩 시간이 일시적으로 길어졌다는 문의가 접수되었다.\n\n3. 후속 조치\n점검 전후 로딩 시간을 비교하고 영향 범위를 확인한다.',
  },
  {
    title: '신규 시즌 밸런스 테스트 결과',
    author: '김민재',
    date: '11/12 17:40',
    body: '1. 테스트 결과\n신규 시즌 밸런스 QA 1차를 완료했다.\n\n2. 후속 검증\n확인된 밸런스 이슈를 보완하고 2차 QA를 진행한다.',
  },
  {
    title: '10월 결제 지표 회고',
    author: '정유나',
    date: '11/3 10:30',
    body: '1. 결제 지표 회고\n10월 결제 흐름과 오류 문의를 검토했다.\n\n2. 개선 항목\n결제 오류의 원인을 분류하고 개선 결과를 다음 기간과 비교한다.',
  },
];

export const documentBodies: Record<string, string> = {
  '11/30 일간 보고':
    '1. 오늘 진행한 일\n라이브 운영 이슈를 정리하고 점검 공지 초안을 작성했다.\n\n2. 내일 계획\n점검 결과를 확인하고 담당자와 후속 작업을 공유한다.',
  '10월 성과 보고':
    '1. 월간 성과\n주요 이벤트와 운영 결과를 정리했다.\n\n2. 검토 사항\n월간 KPI와 이벤트별 지표를 비교하고 다음 달 운영 계획을 검토한다.',
  '11월 3주차 주간 보고':
    '1. 이번 주 요약\n예정된 라이브 운영과 점검을 완료했다.\n\n2. 완료 사항\n팀장 승인을 마치고 참조자 두 명에게 보고서를 전달했다.\n\n3. 다음 주 계획\n후속 개선 작업과 겨울 업데이트 준비를 이어 간다.',

  '11월 4주차 주간 보고': defaultBody,
  '로딩 시간 최적화 개선 보고': improvementBody,
  '블록 이벤트 밸런스 개선안':
    '1. 문제 상황\n블록 이벤트의 보상과 난이도 밸런스를 점검한다.\n\n2. 개선안\n테스트 결과를 기준으로 보상과 난이도를 조정한다.',
  '겨울 업데이트 성과 보고': deliveredDocs[0].body,
  '몬스터 디펜스 주간 회의록':
    '1. 회의 안건\n몬스터 디펜스의 이번 주 개발 진행과 밸런스 테스트 결과를 검토한다.\n\n2. 결정 사항\n웨이브별 난이도와 신규 몬스터 보상을 조정한다.\n\n3. 후속 작업\n담당자별 수정 일정을 정리하고 다음 주 테스트에서 반영 결과를 확인한다.',
  '프로토타입 1차 회의록':
    '1. 회의 안건\n신규 IP 프로토타입의 1차 개발 결과를 검토한다.\n\n2. 후속 작업\n검토 의견을 정리하고 다음 구현 범위를 합의한다.',
  '블록퍼즐 유저 반응 · 11월 4주':
    '1. 주요 지표\n블록퍼즐 모바일 추천 비율은 76%로 지난주보다 2%p 높아졌다.\n\n2. 후속 분석\n속성별 반응을 확인하고 다음 주 추이를 비교한다.',
  '서버 점검 공지 개선 보고':
    '1. 점검 공지 개선\n점검 공지에 결과와 영향을 함께 안내한다.\n\n2. 보완 사항\n점검 결과에 대한 근거와 수치를 보완한다.',
};
