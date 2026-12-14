/** 오목이 브리핑 배너의 첫 말 */
export function omokScheduleLine(count: number) {
  return count ? `오늘 일정이 ${count}개 있어요` : '오늘 등록된 일정이 없어요';
}
