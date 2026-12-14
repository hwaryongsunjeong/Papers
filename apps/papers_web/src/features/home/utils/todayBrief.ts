/** 오목이 브리핑 배너의 첫 말 */
export function omokScheduleLine(count: number) {
  return count
    ? `오늘은 일정이 ${count}개 있어요!`
    : '오늘은 등록된 일정이 없어요. 계획이 생기면 알려 주세요!';
}
