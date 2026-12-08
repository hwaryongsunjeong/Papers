export const weekName = (week: number) =>
  (week > 0 ? '11월 ' + week : '10월 ' + (week + 4)) + '주';
export const weekDate = (week: number) =>
  week > 0 ? '11/' + (week * 7 - 1) : '10/' + ((week + 4) * 7 + 2);
export const signed = (value: number) => (value > 0 ? '+' : '') + value;

